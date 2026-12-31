import { renewalRecoveryEmail, renewalNeedsConfirmation } from "./membership-recovery";
import { enqueueMembershipNotice, publishingJourney, type PublishingJourney } from "./telegram-membership";
import { membershipContractEmail } from "./membership-contract-email";
import { renewalReceiptEmail } from "./payment-emails";
import { membershipTermsAnnual } from "./membership-terms-monthly";
import { crossBorderTurnoverHold } from "./membership-turnover";
import { membershipCheckoutTax, membershipTaxMode, membershipTaxPhase } from "./membership-tax";
import { createHash, randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { annualContributionOption, isRecurringContribution, type MembershipInterval } from "./membership-contribution";
import { and, desc, eq, gt, isNotNull, like, lte, sql } from "drizzle-orm";
import { getDb, getServiceDb } from "@/db";
import { membershipBilling, membershipBillingEvents, membershipBillingMail, membershipScheduledChanges, publishingMemberships, users } from "@/db/schema";
import { hasSimplifiedInvoiceAmount, membershipCheckoutBilling, stripe } from "./stripe-membership";
import { ANNUAL_CHANGE_CONSENT_VERSION, annualChangeConsent, contribution, MEMBERSHIP_TERMS_VERSION, renewalGraceEnd, membershipPaymentsEnabled, stripeSetting, unpaidEndsAt, type MembershipLocale } from "./membership-contract";
import { siteUrl } from "./bot";
import { refundRemainingMembership } from "./membership-refunds";
import type { Executor } from "./post-limits";
import { Refusal } from "./refusal";
import { reportError } from "./report-error";

export class BillingConflict extends Refusal {}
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

async function recurringPrice(cents: number, interval: MembershipInterval): Promise<string> {
  const product = stripeSetting("MEMBERSHIP_PRODUCT")!;
  const configuredProduct = await stripe().products.retrieve(product);
  const taxCode = process.env.STRIPE_MEMBERSHIP_TAX_CODE;
  if (!configuredProduct.active || 
    (taxCode && stripeId(configuredProduct.tax_code) !== taxCode)) throw new BillingConflict("unavailable");
  const lookup = `simbacasa-${interval === "month" ? "monthly" : "annual"}-${product}-eur-inclusive-${cents}`;
  const api = stripe().prices;
  const matches = (price: Stripe.Price) => price.active && price.unit_amount === cents
    && stripeId(price.product) === product && price.currency === "eur" && price.tax_behavior === "inclusive"
    && price.recurring?.interval === interval && price.recurring.interval_count === 1
    && price.recurring.usage_type === "licensed" && price.billing_scheme === "per_unit" && !price.transform_quantity;
  const keyed = async () => (await api.list({ lookup_keys: [lookup], active: true, limit: 1 })).data.find(matches);
  const standardLookup = interval === "month" && cents === 500 ? "simbacasa_monthly_5"
    : interval === "year" && cents === 3000 ? "simbacasa_annual_30"
    : interval === "year" && cents === 2000 ? "simbacasa_annual_20" : null;
  if (standardLookup) {
    const configured = await api.list({ lookup_keys: [standardLookup], active: true, limit: 1 });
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
      lookup_key: lookup, product, currency: "eur", unit_amount: cents, tax_behavior: "inclusive", recurring: { interval },
    }, { idempotencyKey: lookup });
    return price.id;
  } catch (error) {
    const concurrent = await keyed();
    if (concurrent) return concurrent.id;
    throw error;
  }
}

export async function startRenewalCheckout(userId: string, cents: number, locale: MembershipLocale, consent: unknown, interval: MembershipInterval = "year", journey?: PublishingJourney, selectedOption?: unknown) {
  if (interval !== "year" || !isRecurringContribution(cents, interval, selectedOption)) throw new BillingConflict("amountError");
  if (!membershipPaymentsEnabled() || consent !== MEMBERSHIP_TERMS_VERSION) throw new BillingConflict("consent");
  const option = annualContributionOption(cents, selectedOption);
  return getServiceDb().transaction(async (tx) => {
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
    const [account] = await tx.select({ email: users.accountEmail, verified: users.accountEmailVerifiedAt })
      .from(users).where(eq(users.id, userId));
    const checkoutLocale = locale;
    const annualAmount = contribution(cents, locale);
    const checkoutDisclosure = locale === "de"
      ? `${annualAmount} heute, danach ${annualAmount} pro Jahr bis zur Kündigung. Nach der Kündigung kannst du bis zum Ende des bezahlten Zeitraums weiter veröffentlichen.`
      : `${annualAmount} today, then ${annualAmount} every year until you cancel. You keep publishing access through the paid period after cancelling.`;
    let previousCheckout = previous?.checkoutId ?? "first";
    if (previous?.checkoutId && !previous.subscriptionId) {
      const session = await stripe().checkout.sessions.retrieve(previous.checkoutId);
      if (session.status === "complete") throw new BillingConflict("processing");
      if (session.status === "open" && session.url) {
        if (previous.consentVersion === MEMBERSHIP_TERMS_VERSION && previous.billingInterval === interval && previous.contributionCents === cents && previous.email === "" && previous.locale === locale && session.locale === checkoutLocale
          && session.custom_text?.submit?.message === checkoutDisclosure
          && session.consent_collection?.terms_of_service === "required"
          && session.metadata?.membershipContributionOption === option && session.metadata?.membershipTaxMode === taxMode && session.metadata?.membershipTaxPhase === taxPhase) {
          if (journey) await tx.update(membershipBillingEvents)
            .set({ details: sql`${membershipBillingEvents.details} || ${JSON.stringify({ journey })}::jsonb` })
            .where(and(eq(membershipBillingEvents.key, session.id), eq(membershipBillingEvents.userId, userId)));
          return session.url;
        }
        await stripe().checkout.sessions.expire(session.id);
      }
      previousCheckout = session.id;
    }

    const key = Buffer.from(JSON.stringify([userId, previousCheckout, interval, cents, option, locale, checkoutLocale, taxMode, taxPhase, MEMBERSHIP_TERMS_VERSION, "annual-checkout-branding-v1", checkoutDisclosure]))
      .toString("base64url");
    const attempt = createHash("sha256").update(key).digest("hex");
    const metadata = { userId, membershipAttempt: attempt, membershipContributionOption: option, membershipTaxMode: taxMode, membershipTaxPhase: taxPhase };
    const session = await stripe().checkout.sessions.create({
      mode: "subscription",
      branding_settings: { display_name: "SimbaCasa" },
      custom_text: { submit: { message: checkoutDisclosure } },
      client_reference_id: userId,
      ...(account?.email && account.verified ? { customer_email: account.email } : {}),
      ...membershipCheckoutBilling(cents),
      ...membershipCheckoutTax(taxMode),
      locale: checkoutLocale,
      metadata,
      consent_collection: { terms_of_service: "required" },
      subscription_data: { metadata },
      line_items: [{
        quantity: 1,
        price: await recurringPrice(cents, interval),
      }],
      success_url: siteUrl(`/membership?checkout=returned&lang=${locale}`),
      cancel_url: siteUrl(`/membership?lang=${locale}&amount=${cents / 100}&interval=${interval}&option=${option}`),
    }, { idempotencyKey: `membership-checkout-${attempt}` });
    if (!session.url) throw new Error("Missing Checkout URL");
    const entry = {
      checkoutId: session.id, subscriptionId: null, customerId: null, status: "pending", email: "", locale,
      contributionCents: cents, billingInterval: interval, consentVersion: MEMBERSHIP_TERMS_VERSION, consentAt: now,
      startsAt: null, renewalAt: null, cancelAt: null, graceUntil: null,
      failedInvoiceId: null, failedPeriodAt: null, firstTermEndsAt: null,
    };
    await tx.insert(membershipBilling).values({ userId, ...entry })
      .onConflictDoUpdate({ target: membershipBilling.userId, set: entry });
    await tx.insert(membershipBillingEvents).values({
      key: session.id, userId, kind: "renewal-consent",
      details: { journey, attempt, version: MEMBERSHIP_TERMS_VERSION, amountCents: cents, interval, locale, option,
        terms: membershipTermsAnnual()[locale].map(([heading, paragraph]) => `${heading}\n${paragraph}`).join("\n\n") },
    }).onConflictDoNothing();
    return session.url;
  });
}

export async function scheduledMembershipChange(userId: string, db: Executor = getDb()) {
  const [change] = await db.select().from(membershipScheduledChanges).where(eq(membershipScheduledChanges.userId, userId));
  return change;
}

export async function clearMembershipSchedule(db: Executor, userId: string, current: Stripe.Subscription) {
  const scheduled = await scheduledMembershipChange(userId, db);
  const remote = stripeId(current.schedule);
  if (remote) {
    if (!scheduled || scheduled.scheduleId !== remote || scheduled.subscriptionId !== current.id) {
      throw new BillingConflict("changeUnavailable");
    }
    await stripe().subscriptionSchedules.release(remote, { preserve_cancel_date: true });
  }
  if (scheduled?.subscriptionId === current.id) {
    await db.insert(membershipBillingEvents).values({
      key: `schedule-released:${scheduled.scheduleId}`, userId, kind: "schedule-released",
      details: { subscriptionId: current.id },
    }).onConflictDoNothing();
    await db.delete(membershipScheduledChanges).where(eq(membershipScheduledChanges.userId, userId));
  }
}

async function scheduleMembershipPrice(db: Executor, row: Billing, current: Stripe.Subscription,
  item: Stripe.SubscriptionItem, interval: MembershipInterval, cents: number) {
  const price = await recurringPrice(cents, interval);
  if (price === item.price.id) {
    await clearMembershipSchedule(db, row.userId, current);
    return;
  }
  const client = stripe();
  const existing = stripeId(current.schedule);
  let schedule = existing ? await client.subscriptionSchedules.retrieve(existing) : null;
  if (!schedule || schedule.metadata?.simbacasaMembership !== current.id) {
    const [release] = await db.select({ key: membershipBillingEvents.key }).from(membershipBillingEvents)
      .where(and(eq(membershipBillingEvents.userId, row.userId), eq(membershipBillingEvents.kind, "schedule-released"),
        sql`${membershipBillingEvents.details}->>'subscriptionId' = ${current.id}`))
      .orderBy(desc(membershipBillingEvents.createdAt), desc(membershipBillingEvents.key)).limit(1);
    const create = (generation: string) => client.subscriptionSchedules.create({ from_subscription: current.id },
      { idempotencyKey: `membership-schedule:${current.id}:${item.current_period_end}:${generation}` });
    const created = await create(release?.key ?? "initial");
    if (schedule && schedule.id !== created.id) throw new BillingConflict("changeUnavailable");
    schedule = await client.subscriptionSchedules.retrieve(created.id);
    // A prior release can have completed at Stripe before the database transaction committed.
    if (!existing && schedule.status === "released") schedule = await create(`released:${schedule.id}`);
  }
  const phaseStart = schedule.current_phase?.start_date;
  if (!phaseStart || phaseStart >= item.current_period_end || !schedule.phases.some(phase => phase.start_date === phaseStart)) {
    throw new BillingConflict("changeUnavailable");
  }
  const defaults: Stripe.SubscriptionScheduleUpdateParams.Phase = {
    items: [{ price: item.price.id, quantity: 1 }],
    proration_behavior: "none",
    collection_method: current.collection_method,
    automatic_tax: { enabled: current.automatic_tax.enabled },
    default_tax_rates: current.automatic_tax.enabled ? undefined : current.default_tax_rates?.map(rate => rate.id),
    default_payment_method: stripeId(current.default_payment_method),
  };
  await client.subscriptionSchedules.update(schedule.id, {
    end_behavior: "release",
    proration_behavior: "none",
    metadata: { simbacasaMembership: current.id },
    phases: [
      { ...defaults, start_date: phaseStart, end_date: item.current_period_end },
      { ...defaults, start_date: item.current_period_end, duration: { interval, interval_count: 1 },
        billing_cycle_anchor: "phase_start", items: [{ price, quantity: 1 }] },
    ],
  });
  const entry = {
    userId: row.userId, subscriptionId: current.id, scheduleId: schedule.id, priceId: price,
    billingInterval: interval, contributionCents: cents, effectiveAt: asDate(item.current_period_end),
  };
  await db.insert(membershipScheduledChanges).values(entry)
    .onConflictDoUpdate({ target: membershipScheduledChanges.userId, set: entry });
}

export async function subscriptionState(db: Executor, row: Billing, subscription: Stripe.Subscription) {
  const item = subscription.items.data[0];
  const scheduled = await scheduledMembershipChange(row.userId, db);
  const transitioned = Boolean(item && scheduled?.subscriptionId === subscription.id && scheduled.priceId === item.price.id
    && scheduled.effectiveAt <= asDate(item.current_period_start) && item.price.recurring?.interval === scheduled.billingInterval);
  if (!item || subscription.items.data.length !== 1 || (!transitioned && item.price.recurring?.interval !== row.billingInterval)) {
    throw new Error("Unexpected membership subscription items");
  }
  await db.update(membershipBilling).set({
    subscriptionId: subscription.id, customerId: stripeId(subscription.customer), status: subscription.status,
    startsAt: row.startsAt ?? asDate(subscription.start_date),
    renewalAt: asDate(item.current_period_end),
    cancelAt: subscription.cancel_at ? asDate(subscription.cancel_at) : null,
    contributionCents: item.price.unit_amount ?? row.contributionCents,
    billingInterval: transitioned ? scheduled!.billingInterval : row.billingInterval,
    ...(subscription.status === "canceled" ? { graceUntil: null } : {}),
  }).where(eq(membershipBilling.userId, row.userId));
  if (scheduled?.subscriptionId === subscription.id && (transitioned || subscription.status === "canceled")) {
    await db.delete(membershipScheduledChanges).where(eq(membershipScheduledChanges.userId, row.userId));
  }
  return item;
}

/** Checkout saves a card on the subscription, and Stripe charges that one first. Without this, a member who pays
 * a declined renewal with a new card is charged on the old one again next year. */
async function keepWorkingCard(subscription: Stripe.Subscription, invoiceId: string) {
  try {
    const invoice = await stripe().invoices.retrieve(invoiceId, { expand: ["payments.data.payment.payment_intent"] });
    const intent = invoice.payments?.data.find(link => link.status === "paid")?.payment.payment_intent;
    const card = intent && typeof intent !== "string" ? stripeId(intent.payment_method) : undefined;
    if (!card || card === stripeId(subscription.default_payment_method)) return;
    await stripe().subscriptions.update(subscription.id, { default_payment_method: card });
    // Stripe's payment page only saves a new card while the customer has no default of their own.
    const customer = stripeId(subscription.customer);
    if (customer) await stripe().customers.update(customer, { invoice_settings: { default_payment_method: "" } });
  } catch (error) {
    // The payment is already recorded, so it must not fail with this.
    reportError(error, "Saving the card for the next renewal");
  }
}

export async function processRenewalEvent(event: Pick<Stripe.Event, "id" | "type" | "data">) {
  if (!membershipPaymentsEnabled()) return;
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

  let recoveredInvoice: string | undefined;
  await getServiceDb().transaction(async (tx) => {
    await billingLock(tx, userId);
    const row = await billingFor(userId, tx);
    if (!row?.checkoutId || row.status === "withdrawn" || (row.subscriptionId && row.subscriptionId !== subId)) return;
    const [consent] = await tx.select().from(membershipBillingEvents).where(eq(membershipBillingEvents.key, row.checkoutId));
    const recordedConsent = consent?.details as { attempt?: string; version?: string; terms?: string; journey?: unknown; option?: unknown } | undefined;
    if (recordedConsent?.attempt !== membershipAttempt) return;
    const session = checkout ?? await stripe().checkout.sessions.retrieve(row.checkoutId);
    if (session.id !== row.checkoutId || session.consent?.terms_of_service !== "accepted") return;
    if (session.client_reference_id && session.client_reference_id !== userId) return;
    const customerId = stripeId(initial.customer);
    if ((row.customerId && row.customerId !== customerId) || (session.customer && stripeId(session.customer) !== customerId)) return;

    const checkoutEmail = (session.customer_details?.email ?? session.customer_email)?.trim().toLowerCase();
    let email = row.email || checkoutEmail;
    if (!email && customerId) {
      const customer = await stripe().customers.retrieve(customerId);
      if (!customer.deleted) email = customer.email?.trim().toLowerCase();
    }
    if (!email) throw new Error("Missing membership billing email");

    const inserted = await tx.insert(membershipBillingEvents).values({
      key: event.id, userId, kind: event.type, details: { subscriptionId: subId, invoiceId: invoice?.id },
    }).onConflictDoNothing().returning({ key: membershipBillingEvents.key });
    if (!inserted.length) {
      // A previous handler can have recorded the event without granting its paid period.
      if (event.type !== "invoice.paid" || !invoice) return;
      const [period] = await tx.select({ id: publishingMemberships.id }).from(publishingMemberships)
        .where(and(eq(publishingMemberships.userId, userId),
          eq(publishingMemberships.externalRef, `renewal:${subId}:${invoice.id}`))).limit(1);
      if (period) return;
    }

    if (email !== row.email) {
      await tx.update(membershipBilling).set({ email }).where(eq(membershipBilling.userId, userId));
    }
    const current = await stripe().subscriptions.retrieve(subId);
    const item = await subscriptionState(tx, row, current);

    if (current.status === "canceled" && current.ended_at) {
      const ended = asDate(current.ended_at);
      const [withdrawal] = await tx.select({ key: membershipBillingEvents.key }).from(membershipBillingEvents)
        .where(eq(membershipBillingEvents.key, `withdrawal-pending:${subId}`));
      // The bank already returned a disputed payment, so there is nothing left for us to refund.
      const returned = current.cancellation_details?.reason === "payment_disputed";
      if (row.cancelAt && !row.failedInvoiceId && !withdrawal && !returned) await refundRemainingMembership(tx, userId, subId, ended, row.locale);
      await tx.update(publishingMemberships).set({ endsAt: ended })
        .where(and(eq(publishingMemberships.userId, userId), gt(publishingMemberships.endsAt, ended),
          lte(publishingMemberships.startsAt, ended), like(publishingMemberships.externalRef, `renewal:${subId}:%`)));
    }

    const invoiceId = invoice && ["invoice.paid", "invoice.payment_failed", "invoice.payment_action_required"].includes(event.type) ? invoice.id
      : checkout?.payment_status === "paid" ? stripeId(checkout.invoice) : undefined;
    if (!invoiceId) return;
    const recoveryEvent = event.type === "invoice.payment_failed" || event.type === "invoice.payment_action_required";
    const billingInvoice = await stripe().invoices.retrieve(invoiceId, recoveryEvent ? {
      expand: ["payments.data.payment.payment_intent"],
    } : undefined);
    if (stripeId(billingInvoice.parent?.subscription_details?.subscription) !== subId) return;
    const charges = billingInvoice.lines.data.filter((line) => {
      const details = line.parent?.subscription_item_details;
      if (!details || details.proration) return false;
      const lineSubscription = stripeId(details.subscription);
      if (lineSubscription && lineSubscription !== subId) return false;
      // A schedule can replace the subscription item before a delayed invoice is replayed.
      return details.subscription_item === item.id
        || (lineSubscription === subId && line.period.end <= item.current_period_start);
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
      const [prior] = await tx.select({ id: publishingMemberships.id }).from(publishingMemberships)
        .where(and(eq(publishingMemberships.userId, userId), eq(publishingMemberships.source, "payment"),
          sql`${publishingMemberships.externalRef} is distinct from ${key}`)).limit(1);
      const payment = end > start ? await tx.insert(publishingMemberships).values({
        userId, startsAt: start, endsAt: end, source: "payment", externalRef: key,
        amountCents: billingInvoice.amount_paid, currency: "eur",
        ...(billingInvoice.status_transitions?.paid_at ? { createdAt: asDate(billingInvoice.status_transitions.paid_at) } : {}),
      }).onConflictDoNothing().returning({ id: publishingMemberships.id }) : [];
      if (payment.length && row.billingInterval === "year") {
        await tx.insert(membershipBillingEvents).values({
          key: `annual-payment:${invoiceId}`, userId,
          kind: billingInvoice.billing_reason === "subscription_create" ? "annual-first-payment" : "annual-renewal",
          details: { amountCents: billingInvoice.amount_paid, checkoutId: row.checkoutId, option: recordedConsent.option },
        }).onConflictDoNothing();
      }
      const paid = { amountCents: billingInvoice.amount_paid, until: end,
        paidAt: billingInvoice.status_transitions?.paid_at ? asDate(billingInvoice.status_transitions.paid_at) : start };
      if (payment.length && current.status === "active") {
        if (billingInvoice.billing_reason === "subscription_create") {
          await enqueueMembershipNotice(tx, userId, `activated:${subId}`, {
            notice: prior ? "reactivated" : "paid", journey: publishingJourney(recordedConsent.journey),
            confirmed: Boolean(recordedConsent.terms && recordedConsent.version),
          });
        } else if (row.failedInvoiceId === invoiceId) {
          recoveredInvoice = invoiceId;
          // That email is the receipt too, so there is no second one.
          await enqueueMembershipNotice(tx, userId, `recovered:${invoiceId}`, {
            notice: "recovered", receipt: { invoice: key, text: renewalReceiptEmail(paid).text },
          });
        }
      }
      if (payment.length && billingInvoice.billing_reason !== "subscription_create"
        && !(current.status === "active" && row.failedInvoiceId === invoiceId)) {
        await tx.insert(membershipBillingMail).values({
          key: `receipt:${invoiceId}`, userId, kind: "receipt", periodAt: start,
          payload: { ...renewalReceiptEmail(paid), invoice: key },
        }).onConflictDoNothing();
      }
      if (current.status === "active") {
        await tx.update(membershipBilling).set({
          graceUntil: null, failedInvoiceId: null, failedPeriodAt: null,
          ...(billingInvoice.billing_reason === "subscription_create" ? { firstTermEndsAt: asDate(line.period.end) } : {}),
        }).where(eq(membershipBilling.userId, userId));
      }
      if (billingInvoice.billing_reason === "subscription_create" && recordedConsent.terms && recordedConsent.version) {
        const payload = membershipContractEmail({
          locale: row.locale, reference: subId, version: recordedConsent.version, terms: recordedConsent.terms,
          amountCents: billingInvoice.amount_paid, interval: row.billingInterval, startsAt: start, renewsAt: asDate(line.period.end), invoice: key,
        });
        await tx.insert(membershipBillingMail).values({
          key: `contract:${subId}`, userId, kind: "contract", periodAt: start, payload,
        }).onConflictDoNothing();
      }
    } else if (recoveryEvent && billingInvoice.billing_reason === "subscription_cycle"
      && billingInvoice.status === "open" && stripeId(billingInvoice.customer) === customerId
      && ["past_due", "unpaid"].includes(current.status) && item.current_period_start === line.period.start) {
      const needsConfirmation = renewalNeedsConfirmation(billingInvoice, event.type);
      if (event.type === "invoice.payment_action_required" && !needsConfirmation) return;
      await tx.update(membershipBilling).set({ graceUntil: renewalGraceEnd(start), failedInvoiceId: invoiceId, failedPeriodAt: start })
        .where(eq(membershipBilling.userId, userId));
      if (!needsConfirmation) await enqueueMembershipNotice(tx, userId, `failed:${invoiceId}`, { notice: "failed" });
      await tx.insert(membershipBillingMail).values({ key: `failed:${invoiceId}`, userId, kind: "failed", periodAt: start,
        ...(needsConfirmation ? { payload: renewalRecoveryEmail(invoiceId) } : {}),
      })
        .onConflictDoNothing();
    }
  });
  // Only once, so a card the member chooses later stays.
  if (recoveredInvoice) await keepWorkingCard(initial, recoveredInvoice);
  return userId;
}

/** Stripe Portal writes billing details to the Stripe Customer, never the public member profile. */
export async function syncBillingEmail(customerId: string) {
  if (!membershipPaymentsEnabled()) return;
  const [owner] = await getDb().select({ userId: membershipBilling.userId }).from(membershipBilling)
    .where(eq(membershipBilling.customerId, customerId));
  if (!owner) return;
  return getServiceDb().transaction(async (tx) => {
    await billingLock(tx, owner.userId);
    const row = await billingFor(owner.userId, tx);
    if (!row || row.customerId !== customerId) return;
    const customer = await stripe().customers.retrieve(customerId);
    if (customer.deleted) return;
    const email = customer.email?.trim().toLowerCase();
    if (email && email !== row.email) {
      await tx.update(membershipBilling).set({ email }).where(eq(membershipBilling.userId, owner.userId));
    }
    return owner.userId;
  });
}

type BillingAction = { kind: "amount"; cents: number; interval?: MembershipInterval; consent?: { version: string; amountCents: number; renewalAt: string; locale: MembershipLocale } } | { kind: "cancel"; declaration?: true } | { kind: "reactivate" | "portal" };

export async function manageRecurringMembership(userId: string, action: BillingAction) {
  if (!membershipPaymentsEnabled()) throw new BillingConflict("unavailable");
  return getServiceDb().transaction(async (tx) => {
    await billingLock(tx, userId);
    const row = await billingFor(userId, tx);
    if (!row?.subscriptionId || !row.customerId) throw new BillingConflict("unavailable");
    const [withdrawing] = await tx.select({ key: membershipBillingEvents.key }).from(membershipBillingEvents)
      .where(eq(membershipBillingEvents.key, `withdrawal-pending:${row.subscriptionId}`));
    if (withdrawing) throw new BillingConflict("processing");
    if (action.kind === "portal") {
      const session = await stripe().billingPortal.sessions.create({
        customer: row.customerId, locale: row.locale, return_url: siteUrl(`/membership?billing=returned&lang=${row.locale}`),
      });
      return { url: session.url };
    }
    const current = await stripe().subscriptions.retrieve(row.subscriptionId);
    const item = current.items.data[0];
    if (!item || !["active", "past_due"].includes(current.status)) throw new BillingConflict("unavailable");
    const now = new Date();
    let updated: Stripe.Subscription;
    if (action.kind === "amount") {
      const interval = action.interval ?? row.billingInterval;
      if (interval !== row.billingInterval || !isRecurringContribution(action.cents, interval)) throw new BillingConflict("amountError");
      if (item.price.recurring?.interval !== row.billingInterval || current.items.data.length !== 1 || (item.quantity ?? 1) !== 1
        || (current.discounts?.length ?? 0) > 0 || current.status !== "active" || current.cancel_at || current.cancel_at_period_end
        || item.current_period_end * 1000 <= now.getTime()) throw new BillingConflict("changeUnavailable");
      const effectiveAt = asDate(item.current_period_end);
      const consent = interval === "year" ? action.consent : undefined;
      if (interval === "year") {
        if (consent?.version !== ANNUAL_CHANGE_CONSENT_VERSION || consent.amountCents !== action.cents) {
          throw new BillingConflict("consent");
        }
        if (consent.renewalAt !== effectiveAt.toISOString()) throw new BillingConflict("renewalChanged");
      }
      if (!hasSimplifiedInvoiceAmount(action.cents) && process.env.STRIPE_SIMPLIFIED_INVOICES === "1") {
        const customer = await stripe().customers.retrieve(row.customerId);
        if (customer.deleted || !customer.name || !customer.address?.line1 || !customer.address.city || !customer.address.country) {
          throw new BillingConflict("billingDetailsRequired");
        }
      }
      await scheduleMembershipPrice(tx, row, current, item, interval, action.cents);
      await tx.insert(membershipBillingEvents).values({
        key: `action:${randomUUID()}`, userId, kind: "amount",
        details: {
          cents: action.cents, interval, effectiveAt: effectiveAt.toISOString(), subscriptionId: current.id,
          ...(consent ? {
            consentVersion: ANNUAL_CHANGE_CONSENT_VERSION,
            locale: consent.locale,
            consentText: annualChangeConsent(action.cents, effectiveAt, consent.locale),
          } : {}),
        },
      });
      return { ok: true };
    } else if (action.kind === "cancel") {
      if (current.cancel_at) {
        await subscriptionState(tx, row, current);
        return { ok: true };
      }
      await clearMembershipSchedule(tx, userId, current);
      const effective = asDate(item.current_period_end);
      if (effective <= now) throw new BillingConflict("processing");
      updated = await stripe().subscriptions.update(current.id, {
        cancel_at: Math.floor(effective.getTime() / 1000), proration_behavior: "none",
      });
      if (!action.declaration) await tx.insert(membershipBillingMail).values({
        key: `cancelled:${current.id}:${now.toISOString()}`, userId, kind: "cancelled", periodAt: effective,
      }).onConflictDoNothing();
    } else {
      if (!current.cancel_at) return { ok: true };
      updated = await stripe().subscriptions.update(current.id, { cancel_at: "", proration_behavior: "none" });
    }
    await subscriptionState(tx, row, updated);
    if (action.kind === "cancel" && updated.cancel_at) {
      await enqueueMembershipNotice(tx, userId, `cancel:${updated.id}:${updated.cancel_at}`, {
        notice: "cancelled", end: asDate(updated.cancel_at).toISOString(),
      });
    } else if (action.kind === "reactivate" && updated.status === "active" && !updated.cancel_at) {
      await enqueueMembershipNotice(tx, userId, `reactivated:${updated.id}:${current.cancel_at}:${Date.now()}`, { notice: "continued" });
    }
    await tx.insert(membershipBillingEvents).values({
      key: `action:${randomUUID()}`, userId, kind: action.kind,
      details: { interval: row.billingInterval, amountCents: updated.items.data[0]?.price.unit_amount, cancelAt: updated.cancel_at, previousAmountCents: item.price.unit_amount },
    }).onConflictDoNothing();
    return { ok: true };
  });
}


/** Stop future test charges before the local account and Stripe mapping are removed. */
export async function closeBillingBeforeAccountDeletion(userId: string, db: Executor) {
  const row = await billingFor(userId, db);
  if (!row?.subscriptionId && !row?.checkoutId) return;
  if (row.subscriptionId && ["canceled", "incomplete_expired", "withdrawn"].includes(row.status)) return;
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
  if (!membershipPaymentsEnabled()) return 0;
  const db = getDb();
  const candidates = await db.select().from(membershipBilling)
    .where(and(isNotNull(membershipBilling.failedInvoiceId),
      lte(membershipBilling.failedPeriodAt, new Date(now.getTime() - 30 * 86_400_000)))).limit(50);
  let ended = 0;
  for (const candidate of candidates) {
    const closed = await getServiceDb().transaction(async (tx) => {
      await billingLock(tx, candidate.userId);
      const row = await billingFor(candidate.userId, tx);
      if (!row?.failedInvoiceId || row.failedInvoiceId !== candidate.failedInvoiceId || !row.failedPeriodAt
        || unpaidEndsAt(row.failedPeriodAt) > now || !row.subscriptionId || row.status === "withdrawn") return false;
      const [withdrawing] = await tx.select({ key: membershipBillingEvents.key }).from(membershipBillingEvents)
        .where(eq(membershipBillingEvents.key, `withdrawal-pending:${row.subscriptionId}`));
      if (withdrawing) return false;
      const invoice = await stripe().invoices.retrieve(row.failedInvoiceId);
      if (invoice.status === "paid") return false;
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
    }).catch((error) => {
      console.error("Could not reconcile an unpaid membership renewal");
      reportError(error, "Unpaid membership renewal");
      return false;
    });
    if (closed) ended++;
  }
  return ended;
}

/** Recover missed Stripe events from current, test-mode provider state. */
export async function reconcileRecurringMemberships(now = new Date(), limit = 30) {
  if (!membershipPaymentsEnabled()) return { checked: 0, failed: 0 };
  const db = getDb();
  const candidates = await db.select({
    userId: membershipBilling.userId, checkoutId: membershipBilling.checkoutId,
    subscriptionId: membershipBilling.subscriptionId,
  }).from(membershipBilling)
    .where(sql`${membershipBilling.checkoutId} IS NOT NULL AND ${membershipBilling.status}
      NOT IN ('canceled', 'incomplete_expired', 'withdrawn')`)
    .orderBy(sql`(
      SELECT max(e.created_at) FROM membership_billing_events e
      WHERE e.user_id = ${membershipBilling.userId} AND e.kind = 'reconciliation-checked'
    ) NULLS FIRST`, membershipBilling.userId).limit(limit);
  let failed = 0;
  for (const candidate of candidates) {
    try {
      const session = await stripe().checkout.sessions.retrieve(candidate.checkoutId!);
      if (session.status !== "complete") continue;
      const subscription = stripeId(session.subscription) ?? candidate.subscriptionId;
      if (!subscription) continue;
      const remote = await stripe().subscriptions.retrieve(subscription);
      const invoiceId = stripeId(remote.latest_invoice);
      const invoice = invoiceId ? await stripe().invoices.retrieve(invoiceId) : null;
      if (invoice?.status === "paid" || (invoice && ["past_due", "unpaid"].includes(remote.status))) {
        const type = invoice.status === "paid" ? "invoice.paid" : "invoice.payment_failed";
        await processRenewalEvent({ id: `reconcile:${invoice.id}:${type}:${remote.status}`,
          type, data: { object: invoice } });
      } else {
        await processRenewalEvent({ id: `reconcile:${remote.id}:${remote.status}:${remote.cancel_at ?? "none"}:${remote.items.data[0]?.price.id ?? "none"}`,
          type: remote.status === "canceled" ? "customer.subscription.deleted" : "customer.subscription.updated",
          data: { object: remote } });
      }
    } catch {
      failed++;
    } finally {
      await db.insert(membershipBillingEvents).values({
        key: `reconcile-check:${candidate.userId}:${now.toISOString()}`, userId: candidate.userId, kind: "reconciliation-checked", createdAt: now,
      }).onConflictDoNothing();
    }
  }
  return { checked: candidates.length, failed };
}
