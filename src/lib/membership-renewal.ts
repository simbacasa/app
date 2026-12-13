import { crossBorderTurnoverHold } from "./membership-turnover";
import { membershipCheckoutTax, membershipTaxMode, membershipTaxPhase } from "./membership-tax";
import { createHash, randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { isMonthlyContribution } from "./membership-contribution";
import { and, desc, eq, gt, isNotNull, like, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { membershipBilling, membershipBillingEvents, membershipBillingMail, publishingMemberships } from "@/db/schema";
import { hasSimplifiedInvoiceAmount, membershipCheckoutBilling, stripe } from "./stripe-membership";
import { MEMBERSHIP_TERMS_VERSION, plannedTermination, renewalGraceEnd, renewalTestEnabled, unpaidEndsAt, type MembershipLocale } from "./membership-contract";
import { siteUrl } from "./bot";
import { refundRemainingMembership } from "./membership-refunds";
import type { Executor } from "./post-limits";

export class BillingConflict extends Error {}
type Billing = typeof membershipBilling.$inferSelect;
const asDate = (time: number) => new Date(time * 1000);
const stripeId = (value: string | { id: string } | null | undefined) => typeof value === "string" ? value : value?.id;

export async function billingFor(userId: string, db: Executor = getDb()): Promise<Billing | null> {
  const [row] = await db.select().from(membershipBilling).where(eq(membershipBilling.userId, userId));
  return row ?? null;
}

export function billingLock(db: Executor, userId: string) {
  return db.execute(sql`select pg_advisory_xact_lock(hashtextextended(${"membership:" + userId}, 0))`);
}

export async function membershipHistory(userId: string) {
  return getDb().select().from(publishingMemberships).where(eq(publishingMemberships.userId, userId))
    .orderBy(desc(publishingMemberships.startsAt));
}

async function monthlyPrice(cents: number): Promise<string> {
  const product = process.env.STRIPE_MEMBERSHIP_PRODUCT!;
  const configuredProduct = await stripe().products.retrieve(product);
  const taxCode = process.env.STRIPE_MEMBERSHIP_TAX_CODE;
  if (!configuredProduct.active || configuredProduct.name !== "SimbaCasa Monthly Membership" ||
    (taxCode && stripeId(configuredProduct.tax_code) !== taxCode)) throw new BillingConflict("unavailable");
  const lookup = `simbacasa-monthly-${product}-eur-inclusive-${cents}`;
  const api = stripe().prices;
  const matches = (price: Stripe.Price) => price.active && price.unit_amount === cents
    && stripeId(price.product) === product && price.currency === "eur" && price.tax_behavior === "inclusive"
    && price.recurring?.interval === "month" && price.recurring.interval_count === 1
    && price.recurring.usage_type === "licensed" && price.billing_scheme === "per_unit" && !price.transform_quantity;
  const keyed = async () => (await api.list({ lookup_keys: [lookup], active: true, limit: 1 })).data.find(matches);
  if (cents === 500 || cents === 1000) {
    const configured = await api.list({ lookup_keys: [`simbacasa_monthly_${cents / 100}`], active: true, limit: 1 });
    const suitable = configured.data.find(matches);
    if (suitable) return suitable.id;
  }
  const known = await keyed();
  if (known) return known.id;
  let cursor: string | undefined;
  do {
    const page = await api.list({ product, currency: "eur", active: true, type: "recurring", limit: 100, starting_after: cursor });
    const suitable = page.data.find(matches);
    if (suitable) return suitable.id;
    cursor = page.has_more ? page.data.at(-1)?.id : undefined;
  } while (cursor);
  try {
    const price = await api.create({
      lookup_key: lookup, product, currency: "eur", unit_amount: cents, tax_behavior: "inclusive", recurring: { interval: "month" },
    }, { idempotencyKey: lookup });
    return price.id;
  } catch (error) {
    const concurrent = await keyed();
    if (concurrent) return concurrent.id;
    throw error;
  }
}

export async function startRenewalCheckout(userId: string, cents: number, locale: MembershipLocale, consent: unknown) {
  if (!isMonthlyContribution(cents)) throw new BillingConflict("amountError");
  if (!renewalTestEnabled() || consent !== MEMBERSHIP_TERMS_VERSION) throw new BillingConflict("consent");
  return getDb().transaction(async (tx) => {
    await billingLock(tx, userId);
    const previous = await billingFor(userId, tx);
    if (previous?.subscriptionId && previous.status !== "withdrawn") {
      const [inProgress] = await tx.select({ key: membershipBillingEvents.key }).from(membershipBillingEvents)
        .where(eq(membershipBillingEvents.key, `withdrawal-pending:${previous.subscriptionId}`));
      if (inProgress) throw new BillingConflict("processing");
    }
    if (previous?.subscriptionId && !["canceled", "incomplete_expired", "withdrawn"].includes(previous.status)) {
      throw new BillingConflict("alreadySubscribed");
    }
    const now = new Date();
    const [existing] = await tx.select({ endsAt: publishingMemberships.endsAt }).from(publishingMemberships)
      .where(and(eq(publishingMemberships.userId, userId), gt(publishingMemberships.endsAt, now))).limit(1);
    if (existing) throw new BillingConflict("alreadyPaid");
    const taxMode = membershipTaxMode();
    const taxPhase = membershipTaxPhase(now);
    if (taxPhase === "destination-test" && (taxMode !== "stripe-tax" || crossBorderTurnoverHold(now, undefined, cents))) {
      throw new BillingConflict("unavailable");
    }
    let previousCheckout = previous?.checkoutId ?? "first";
    if (previous?.checkoutId && !previous.subscriptionId) {
      const session = await stripe().checkout.sessions.retrieve(previous.checkoutId);
      if (session.status === "complete") throw new BillingConflict("processing");
      if (session.status === "open" && session.url) {
        if (previous.billingInterval === "month" && previous.contributionCents === cents && previous.email === "" && previous.locale === locale
          && session.metadata?.membershipTaxMode === taxMode && session.metadata?.membershipTaxPhase === taxPhase) return session.url;
        await stripe().checkout.sessions.expire(session.id);
      }
      previousCheckout = session.id;
    }

    const key = Buffer.from(JSON.stringify([userId, previousCheckout, "month", cents, locale, taxMode, taxPhase, MEMBERSHIP_TERMS_VERSION]))
      .toString("base64url");
    const attempt = createHash("sha256").update(key).digest("hex");
    const metadata = { userId, membershipAttempt: attempt, membershipTaxMode: taxMode, membershipTaxPhase: taxPhase };
    const session = await stripe().checkout.sessions.create({
      mode: "subscription",
      client_reference_id: userId,
      ...membershipCheckoutBilling(cents),
      ...membershipCheckoutTax(taxMode),
      locale,
      metadata,
      consent_collection: { terms_of_service: "required" },
      subscription_data: { metadata },
      line_items: [{
        quantity: 1,
        price: await monthlyPrice(cents),
      }],
      success_url: siteUrl(`/profile/membership?checkout=returned&lang=${locale}`),
      cancel_url: siteUrl(`/membership?lang=${locale}&amount=${cents / 100}`),
    }, { idempotencyKey: `membership-checkout-${attempt}` });
    if (!session.url) throw new Error("Missing Checkout URL");
    const entry = {
      checkoutId: session.id, subscriptionId: null, customerId: null, status: "pending", email: "", locale,
      contributionCents: cents, billingInterval: "month" as const, consentVersion: MEMBERSHIP_TERMS_VERSION, consentAt: now,
      startsAt: null, renewalAt: null, cancelAt: null, graceUntil: null,
      failedInvoiceId: null, failedPeriodAt: null, firstTermEndsAt: null,
    };
    await tx.insert(membershipBilling).values({ userId, ...entry })
      .onConflictDoUpdate({ target: membershipBilling.userId, set: entry });
    await tx.insert(membershipBillingEvents).values({
      key: session.id, userId, kind: "renewal-consent",
      details: { attempt, version: MEMBERSHIP_TERMS_VERSION, amountCents: cents, interval: "month", locale },
    }).onConflictDoNothing();
    return session.url;
  });
}

async function subscriptionState(db: Executor, row: Billing, subscription: Stripe.Subscription) {
  const item = subscription.items.data[0];
  if (!item || subscription.items.data.length !== 1 || item.price.recurring?.interval !== row.billingInterval) {
    throw new Error("Unexpected membership subscription items");
  }
  await db.update(membershipBilling).set({
    subscriptionId: subscription.id, customerId: stripeId(subscription.customer), status: subscription.status,
    startsAt: row.startsAt ?? asDate(subscription.start_date),
    renewalAt: asDate(item.current_period_end),
    cancelAt: subscription.cancel_at ? asDate(subscription.cancel_at) : null,
    contributionCents: item.price.unit_amount ?? row.contributionCents,
    ...(subscription.status === "canceled" ? { graceUntil: null } : {}),
  }).where(eq(membershipBilling.userId, row.userId));
  return item;
}

export async function processRenewalEvent(event: Stripe.Event) {
  if (!renewalTestEnabled() || event.livemode) return;
  const object = event.data.object;
  const invoice = object.object === "invoice" ? object as Stripe.Invoice : null;
  const checkout = object.object === "checkout.session" ? object as Stripe.Checkout.Session : null;
  const subId = invoice ? stripeId(invoice.parent?.subscription_details?.subscription)
    : checkout ? stripeId(checkout.subscription)
    : object.object === "subscription" ? object.id : null;
  if (!subId || (checkout && checkout.consent?.terms_of_service !== "accepted")) return;

  const initial = await stripe().subscriptions.retrieve(subId);
  const { userId, membershipAttempt } = initial.metadata;
  if (!userId || !membershipAttempt) return;

  await getDb().transaction(async (tx) => {
    await billingLock(tx, userId);
    const row = await billingFor(userId, tx);
    if (!row?.checkoutId || row.status === "withdrawn" || (row.subscriptionId && row.subscriptionId !== subId)) return;
    const [consent] = await tx.select().from(membershipBillingEvents).where(eq(membershipBillingEvents.key, row.checkoutId));
    if ((consent?.details as { attempt?: string } | undefined)?.attempt !== membershipAttempt) return;
    const session = checkout ?? await stripe().checkout.sessions.retrieve(row.checkoutId);
    if (session.id !== row.checkoutId || session.consent?.terms_of_service !== "accepted") return;

    const inserted = await tx.insert(membershipBillingEvents).values({
      key: event.id, userId, kind: event.type, details: { subscriptionId: subId, invoiceId: invoice?.id },
    }).onConflictDoNothing().returning({ key: membershipBillingEvents.key });
    if (!inserted.length) return;

    const email = (session.customer_details?.email ?? session.customer_email)?.trim().toLowerCase();
    if (email && email !== row.email) {
      await tx.update(membershipBilling).set({ email }).where(eq(membershipBilling.userId, userId));
    }
    const current = await stripe().subscriptions.retrieve(subId);
    const item = await subscriptionState(tx, row, current);

    if (current.status === "canceled" && current.ended_at) {
      const ended = asDate(current.ended_at);
      const [withdrawal] = await tx.select({ key: membershipBillingEvents.key }).from(membershipBillingEvents)
        .where(eq(membershipBillingEvents.key, `withdrawal-pending:${subId}`));
      if (row.cancelAt && !row.failedInvoiceId && !withdrawal) await refundRemainingMembership(tx, userId, subId, ended);
      await tx.update(publishingMemberships).set({ endsAt: ended })
        .where(and(eq(publishingMemberships.userId, userId), gt(publishingMemberships.endsAt, ended),
          lte(publishingMemberships.startsAt, ended), like(publishingMemberships.externalRef, `renewal:${subId}:%`)));
    }

    const invoiceId = invoice && ["invoice.paid", "invoice.payment_failed"].includes(event.type) ? invoice.id
      : checkout?.payment_status === "paid" ? stripeId(checkout.invoice) : undefined;
    if (!invoiceId) return;
    const billingInvoice = await stripe().invoices.retrieve(invoiceId);
    if (billingInvoice.livemode || stripeId(billingInvoice.parent?.subscription_details?.subscription) !== subId) return;
    const charges = billingInvoice.lines.data.filter((line) => {
      const details = line.parent?.subscription_item_details;
      return details?.subscription_item === item.id && !details.proration;
    });
    const line = charges[0];
    if (!line || charges.length !== 1 || billingInvoice.currency !== "eur") return;
    const start = asDate(line.period.start);
    const end = asDate(Math.min(line.period.end, current.ended_at ?? line.period.end));
    const key = `renewal:${subId}:${invoiceId}`;

    if (billingInvoice.status === "paid" && billingInvoice.amount_paid > 0) {
      if (typeof billingInvoice.total_excluding_tax === "number") {
        await tx.insert(membershipBillingEvents).values({
          key: `membership-invoice:${invoiceId}`, userId, kind: "membership-invoice",
          details: {
            category: "membership_revenue", invoiceId, currency: billingInvoice.currency,
            grossCents: billingInvoice.total, netCents: billingInvoice.total_excluding_tax,
            vatCents: (billingInvoice.total_taxes ?? []).reduce((total, tax) => total + tax.amount, 0),
          },
        }).onConflictDoNothing();
      }
      if (end > start) await tx.insert(publishingMemberships).values({
        userId, startsAt: start, endsAt: end, source: "payment", externalRef: key,
        amountCents: billingInvoice.amount_paid, currency: "eur",
        ...(billingInvoice.status_transitions?.paid_at ? { createdAt: asDate(billingInvoice.status_transitions.paid_at) } : {}),
      }).onConflictDoNothing();
      if (current.status === "active") {
        await tx.update(membershipBilling).set({
          graceUntil: null, failedInvoiceId: null, failedPeriodAt: null,
          ...(billingInvoice.billing_reason === "subscription_create" ? { firstTermEndsAt: asDate(line.period.end) } : {}),
        }).where(eq(membershipBilling.userId, userId));
      }
      await tx.insert(membershipBillingMail).values({ key: `paid:${invoiceId}`, userId, kind: "paid", periodAt: start })
        .onConflictDoNothing();
    } else if (event.type === "invoice.payment_failed" && billingInvoice.billing_reason === "subscription_cycle"
      && ["past_due", "unpaid"].includes(current.status) && item.current_period_start === line.period.start) {
      await tx.update(membershipBilling).set({ graceUntil: renewalGraceEnd(start), failedInvoiceId: invoiceId, failedPeriodAt: start })
        .where(eq(membershipBilling.userId, userId));
      await tx.insert(membershipBillingMail).values({ key: `failed:${invoiceId}`, userId, kind: "failed", periodAt: start })
        .onConflictDoNothing();
    }
  });
  return userId;
}

type BillingAction = { kind: "amount"; cents: number } | { kind: "cancel" | "reactivate" | "portal" };

export async function manageRecurringMembership(userId: string, action: BillingAction) {
  if (!renewalTestEnabled()) throw new BillingConflict("unavailable");
  if (action.kind === "amount" && !isMonthlyContribution(action.cents)) throw new BillingConflict("amountError");
  return getDb().transaction(async (tx) => {
    await billingLock(tx, userId);
    const row = await billingFor(userId, tx);
    if (!row?.subscriptionId || !row.customerId) throw new BillingConflict("unavailable");
    const [withdrawing] = await tx.select({ key: membershipBillingEvents.key }).from(membershipBillingEvents)
      .where(eq(membershipBillingEvents.key, `withdrawal-pending:${row.subscriptionId}`));
    if (withdrawing) throw new BillingConflict("processing");
    if (action.kind === "portal") {
      const session = await stripe().billingPortal.sessions.create({
        customer: row.customerId, return_url: siteUrl("/profile/membership"),
      });
      return { url: session.url };
    }
    const current = await stripe().subscriptions.retrieve(row.subscriptionId);
    const item = current.items.data[0];
    if (!item || !["active", "past_due"].includes(current.status)) throw new BillingConflict("unavailable");
    const now = new Date();
    let updated: Stripe.Subscription;
    if (action.kind === "amount") {
      if (row.billingInterval !== "month" || item.price.recurring?.interval !== "month" ||
        current.status !== "active" || (current.cancel_at !== null && current.cancel_at <= item.current_period_end) || item.current_period_end * 1000 <= now.getTime()) {
        throw new BillingConflict("changeUnavailable");
      }
      if (item.price.unit_amount === action.cents) return { ok: true };
      if (!hasSimplifiedInvoiceAmount(action.cents) && process.env.STRIPE_SIMPLIFIED_INVOICES === "1") {
        const customer = await stripe().customers.retrieve(row.customerId);
        if (customer.deleted || !customer.name || !customer.address?.line1 || !customer.address.city || !customer.address.country) {
          throw new BillingConflict("billingDetailsRequired");
        }
      }
      const price = await monthlyPrice(action.cents);
      updated = await stripe().subscriptions.update(current.id, {
        items: [{ id: item.id, price, quantity: 1 }],
        proration_behavior: "none",
      });
    } else if (action.kind === "cancel") {
      if (current.cancel_at) return { ok: true };
      const initialEnd = new Date(current.start_date * 1000);
      initialEnd.setUTCFullYear(initialEnd.getUTCFullYear() + 1);
      const effective = row.billingInterval === "month"
        ? asDate(item.current_period_end) : plannedTermination(now, row.firstTermEndsAt ?? initialEnd);
      if (effective <= now) throw new BillingConflict("processing");
      updated = await stripe().subscriptions.update(current.id, {
        cancel_at: Math.floor(effective.getTime() / 1000), proration_behavior: "none",
      });
      await tx.insert(membershipBillingMail).values({
        key: `cancelled:${current.id}:${now.toISOString()}`, userId, kind: "cancelled", periodAt: effective,
      });
    } else {
      if (!current.cancel_at) return { ok: true };
      updated = await stripe().subscriptions.update(current.id, { cancel_at: "", proration_behavior: "none" });
    }
    await subscriptionState(tx, row, updated);
    await tx.insert(membershipBillingEvents).values({
      key: `action:${randomUUID()}`, userId, kind: action.kind,
      details: { amountCents: updated.items.data[0]?.price.unit_amount, cancelAt: updated.cancel_at, previousAmountCents: item.price.unit_amount },
    }).onConflictDoNothing();
    return { ok: true };
  });
}


/** Stop future test charges before the local account and Stripe mapping are removed. */
export async function closeBillingBeforeAccountDeletion(userId: string, db: Executor) {
  const row = await billingFor(userId, db);
  if (!row?.subscriptionId && !row?.checkoutId) return;
  if (row.subscriptionId && ["canceled", "incomplete_expired", "withdrawn"].includes(row.status)) return;
  if (!/^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY ?? "")) throw new Error("Cannot close test billing");
  if (row.subscriptionId) {
    const current = await stripe().subscriptions.retrieve(row.subscriptionId);
    if (current.status !== "canceled" && current.status !== "incomplete_expired") {
      await stripe().subscriptions.cancel(current.id, { invoice_now: false, prorate: false });
    }
  } else if (row.checkoutId) {
    const session = await stripe().checkout.sessions.retrieve(row.checkoutId);
    if (session.status === "open") await stripe().checkout.sessions.expire(session.id);
    else if (session.status === "complete") {
      const completedSubscription = stripeId(session.subscription);
      if (completedSubscription) await stripe().subscriptions.cancel(completedSubscription, { invoice_now: false, prorate: false });
    }
  }
}


/** An open invoice must be voided before the subscription is ended for non-payment. */
export async function closeUnpaidRenewals(now = new Date()) {
  if (!renewalTestEnabled()) return 0;
  const db = getDb();
  const candidates = await db.select().from(membershipBilling)
    .where(and(isNotNull(membershipBilling.failedInvoiceId),
      lte(membershipBilling.failedPeriodAt, new Date(now.getTime() - 30 * 86_400_000)))).limit(50);
  let ended = 0;
  for (const candidate of candidates) {
    const closed = await db.transaction(async (tx) => {
      await billingLock(tx, candidate.userId);
      const row = await billingFor(candidate.userId, tx);
      if (!row?.failedInvoiceId || row.failedInvoiceId !== candidate.failedInvoiceId || !row.failedPeriodAt
        || unpaidEndsAt(row.failedPeriodAt) > now || !row.subscriptionId || row.status === "withdrawn") return false;
      const [withdrawing] = await tx.select({ key: membershipBillingEvents.key }).from(membershipBillingEvents)
        .where(eq(membershipBillingEvents.key, `withdrawal-pending:${row.subscriptionId}`));
      if (withdrawing) return false;
      const invoice = await stripe().invoices.retrieve(row.failedInvoiceId);
      if (invoice.livemode || invoice.status === "paid") return false;
      if (invoice.status === "open" || invoice.status === "uncollectible") {
        await stripe().invoices.voidInvoice(invoice.id, {}, { idempotencyKey: `waive-renewal:${invoice.id}` });
      } else if (invoice.status !== "void") {
        throw new Error("Unpaid renewal invoice is not ready to waive");
      }
      const subscription = await stripe().subscriptions.retrieve(row.subscriptionId);
      if (subscription.status !== "canceled") {
        await stripe().subscriptions.cancel(subscription.id, { invoice_now: false, prorate: false });
      }
      await tx.update(membershipBilling).set({
        status: "canceled", graceUntil: null, failedInvoiceId: null, failedPeriodAt: null,
      }).where(eq(membershipBilling.userId, row.userId));
      const key = `unpaid-ended:${invoice.id}`;
      await tx.insert(membershipBillingEvents).values({
        key, userId: row.userId, kind: "unpaid-waived", details: { subscriptionId: subscription.id, invoiceId: invoice.id },
      }).onConflictDoNothing();
      await tx.insert(membershipBillingMail).values({
        key, userId: row.userId, periodAt: now, kind: "ended-unpaid",
      }).onConflictDoNothing();
      return true;
    }).catch(() => {
      console.error("Could not reconcile an unpaid membership renewal");
      return false;
    });
    if (closed) ended++;
  }
  return ended;
}
