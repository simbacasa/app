import { createHash, randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { and, desc, eq, gt, like, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { membershipBilling, membershipBillingEvents, membershipBillingMail, publishingMemberships } from "@/db/schema";
import { stripe } from "./stripe-membership";
import { MEMBERSHIP_TERMS_VERSION, plannedTermination, renewalGraceEnd, renewalTestEnabled, type MembershipLocale } from "./membership-contract";
import { siteUrl } from "./bot";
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

async function annualPrice(cents: number): Promise<string> {
  const product = process.env.STRIPE_MEMBERSHIP_PRODUCT!;
  const lookup = `simbacasa-annual-${product}-${cents}`;
  const existing = await stripe().prices.list({ lookup_keys: [lookup], active: true, limit: 1 });
  const price = existing.data[0] ?? await stripe().prices.create({
    lookup_key: lookup, product, currency: "eur", unit_amount: cents, recurring: { interval: "year" },
  }, { idempotencyKey: lookup });
  return price.id;
}

export async function startRenewalCheckout(userId: string, cents: number, email: string, locale: MembershipLocale, consent: unknown) {
  if (!renewalTestEnabled() || consent !== MEMBERSHIP_TERMS_VERSION) throw new BillingConflict("consent");
  return getDb().transaction(async (tx) => {
    await billingLock(tx, userId);
    const previous = await billingFor(userId, tx);
    if (previous?.subscriptionId && !["canceled", "incomplete_expired"].includes(previous.status)) {
      throw new BillingConflict("alreadySubscribed");
    }
    const now = new Date();
    const [existing] = await tx.select({ endsAt: publishingMemberships.endsAt }).from(publishingMemberships)
      .where(and(eq(publishingMemberships.userId, userId), gt(publishingMemberships.endsAt, now))).limit(1);
    if (existing) throw new BillingConflict("alreadyPaid");
    let previousCheckout = previous?.checkoutId ?? "first";
    if (previous?.checkoutId && !previous.subscriptionId) {
      const session = await stripe().checkout.sessions.retrieve(previous.checkoutId);
      if (session.status === "complete") throw new BillingConflict("processing");
      if (session.status === "open" && session.url) {
        if (previous.contributionCents === cents && previous.email === email && previous.locale === locale) return session.url;
        await stripe().checkout.sessions.expire(session.id);
      }
      previousCheckout = session.id;
    }

    const key = Buffer.from(JSON.stringify([userId, previousCheckout, cents, email, locale, MEMBERSHIP_TERMS_VERSION]))
      .toString("base64url");
    const attempt = createHash("sha256").update(key).digest("hex");
    const metadata = { userId, membershipAttempt: attempt };
    const session = await stripe().checkout.sessions.create({
      mode: "subscription",
      client_reference_id: userId,
      customer_email: email,
      billing_address_collection: "required",
      locale,
      metadata,
      consent_collection: { terms_of_service: "required" },
      subscription_data: { metadata },
      line_items: [{
        quantity: 1,
        price: await annualPrice(cents),
      }],
      success_url: siteUrl(`/profile/membership?checkout=returned&lang=${locale}`),
      cancel_url: siteUrl(`/membership?lang=${locale}`),
    }, { idempotencyKey: `membership-checkout-${attempt}` });
    if (!session.url) throw new Error("Missing Checkout URL");
    const entry = {
      checkoutId: session.id, subscriptionId: null, customerId: null, status: "pending", email, locale,
      contributionCents: cents, consentVersion: MEMBERSHIP_TERMS_VERSION, consentAt: now,
      startsAt: null, renewalAt: null, cancelAt: null, graceUntil: null,
    };
    await tx.insert(membershipBilling).values({ userId, ...entry })
      .onConflictDoUpdate({ target: membershipBilling.userId, set: entry });
    await tx.insert(membershipBillingEvents).values({
      key: session.id, userId, kind: "renewal-consent",
      details: { attempt, version: MEMBERSHIP_TERMS_VERSION, amountCents: cents, interval: "year", locale },
    }).onConflictDoNothing();
    return session.url;
  });
}

async function subscriptionState(db: Executor, row: Billing, subscription: Stripe.Subscription) {
  const item = subscription.items.data[0];
  if (!item || subscription.items.data.length !== 1 || item.price.recurring?.interval !== "year") {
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
    if (!row?.checkoutId || (row.subscriptionId && row.subscriptionId !== subId)) return;
    const [consent] = await tx.select().from(membershipBillingEvents).where(eq(membershipBillingEvents.key, row.checkoutId));
    if ((consent?.details as { attempt?: string } | undefined)?.attempt !== membershipAttempt) return;
    const session = checkout ?? await stripe().checkout.sessions.retrieve(row.checkoutId);
    if (session.id !== row.checkoutId || session.consent?.terms_of_service !== "accepted") return;

    const inserted = await tx.insert(membershipBillingEvents).values({
      key: event.id, userId, kind: event.type, details: { subscriptionId: subId, invoiceId: invoice?.id },
    }).onConflictDoNothing().returning({ key: membershipBillingEvents.key });
    if (!inserted.length) return;

    const current = await stripe().subscriptions.retrieve(subId);
    const item = await subscriptionState(tx, row, current);

    if (current.status === "canceled" && current.ended_at) {
      const ended = asDate(current.ended_at);
      await tx.update(publishingMemberships).set({ endsAt: ended })
        .where(and(eq(publishingMemberships.userId, userId), gt(publishingMemberships.endsAt, ended),
          like(publishingMemberships.externalRef, `renewal:${subId}:%`)));
    }

    if (!invoice || !["invoice.paid", "invoice.payment_failed"].includes(event.type)) return;
    const billingInvoice = await stripe().invoices.retrieve(invoice.id);
    const charges = billingInvoice.lines.data.filter((line) => {
      const details = line.parent?.subscription_item_details;
      return details?.subscription_item === item.id && !details.proration;
    });
    const line = charges[0];
    if (!line || charges.length !== 1 || billingInvoice.currency !== "eur") return;
    const start = asDate(line.period.start);
    const end = asDate(Math.min(line.period.end, current.ended_at ?? line.period.end));
    const key = `renewal:${subId}:${invoice.id}`;

    if (billingInvoice.status === "paid" && billingInvoice.amount_paid > 0) {
      if (end > start) await tx.insert(publishingMemberships).values({
        userId, startsAt: start, endsAt: end, source: "payment", externalRef: key,
        amountCents: billingInvoice.amount_paid, currency: "eur",
      }).onConflictDoNothing();
      if (current.status === "active") {
        await tx.update(membershipBilling).set({ graceUntil: null }).where(eq(membershipBilling.userId, userId));
      }
      await tx.insert(membershipBillingMail).values({ key: `paid:${invoice.id}`, userId, kind: "paid", periodAt: start })
        .onConflictDoNothing();
    } else if (event.type === "invoice.payment_failed" && invoice.billing_reason === "subscription_cycle"
      && current.status === "past_due" && item.current_period_start === line.period.start) {
      await tx.update(membershipBilling).set({ graceUntil: renewalGraceEnd(start) })
        .where(eq(membershipBilling.userId, userId));
      await tx.insert(membershipBillingMail).values({ key: `failed:${invoice.id}`, userId, kind: "failed", periodAt: start })
        .onConflictDoNothing();
    }
  });
  return userId;
}

type BillingAction = { kind: "amount"; cents: number } | { kind: "cancel" | "reactivate" | "portal" };

export async function manageRecurringMembership(userId: string, action: BillingAction) {
  if (!renewalTestEnabled()) throw new BillingConflict("unavailable");
  return getDb().transaction(async (tx) => {
    await billingLock(tx, userId);
    const row = await billingFor(userId, tx);
    if (!row?.subscriptionId || !row.customerId) throw new BillingConflict("unavailable");
    if (action.kind === "portal") {
      const session = await stripe().billingPortal.sessions.create({
        customer: row.customerId, return_url: siteUrl(`/profile/membership?lang=${row.locale}`),
      });
      return { url: session.url };
    }
    const current = await stripe().subscriptions.retrieve(row.subscriptionId);
    const item = current.items.data[0];
    if (!item || !["active", "past_due"].includes(current.status)) throw new BillingConflict("unavailable");
    const now = new Date();
    let updated: Stripe.Subscription;
    if (action.kind === "amount") {
      if (current.status !== "active" || current.cancel_at || item.current_period_end * 1000 - now.getTime() < 5 * 60_000) {
        throw new BillingConflict("changeUnavailable");
      }
      if (item.price.unit_amount === action.cents) return { ok: true };
      const price = await annualPrice(action.cents);
      updated = await stripe().subscriptions.update(current.id, {
        items: [{ id: item.id, price, quantity: 1 }],
        proration_behavior: "none",
      });
    } else if (action.kind === "cancel") {
      if (current.cancel_at) return { ok: true };
      const initialEnd = new Date(current.start_date * 1000);
      initialEnd.setUTCFullYear(initialEnd.getUTCFullYear() + 1);
      const effective = new Date(Math.min(plannedTermination(now, initialEnd).getTime(), item.current_period_end * 1000));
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
  if (row.subscriptionId && ["canceled", "incomplete_expired"].includes(row.status)) return;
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
