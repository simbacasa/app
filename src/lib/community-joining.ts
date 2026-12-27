import { stripeKey, stripeSetting } from "./membership-contract";
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import type Stripe from "stripe";
import { getDb, getServiceDb } from "@/db";
import { communityJoiningPayments, membershipBillingMail, users } from "@/db/schema";
import { siteUrl } from "./bot";
import { eligibleForActivation, JOINING_CENTS, MAX_JOINING_CENTS } from "./community-activation-policy";
import type { MembershipLocale } from "./membership-contract";
import { onboardingReturnPath } from "./onboarding-return";
import { joiningTaxMode, membershipCheckoutTax } from "./membership-tax";
import { joiningReceiptEmail } from "./payment-emails";
import { stripe } from "./stripe-membership";
import { Refusal } from "./refusal";

export { JOINING_CENTS, parseJoiningAmount } from "./community-activation-policy";
const LEGACY_JOINING_CENTS = 700;
export const JOINING_PURPOSE = "community-joining";

export function joiningCheckoutEnabled() {
  return Boolean(stripeKey() && stripeSetting("WEBHOOK_SECRET") && stripeSetting("COMMUNITY_JOINING_PRICE"));
}

export class JoiningCheckoutError extends Refusal {}

const MIN_PAID_JOINING_CENTS = 100;
const HISTORICAL_MIN_PAID_JOINING_CENTS = 50;

/** A finished checkout whose payment was refused afterwards, such as a bank debit. */
async function paymentRefused(client: Stripe, session: Stripe.Checkout.Session) {
  const intentId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
  const intent = intentId ? await client.paymentIntents.retrieve(intentId) : null;
  return Boolean(intent && ["canceled", "requires_payment_method"].includes(intent.status));
}

/** Whether the payment someone is waiting for has failed. If Stripe can't tell us, they keep waiting. */
export async function joiningPaymentFailed(userId: string) {
  if (!joiningCheckoutEnabled()) return false;
  try {
    const [payment] = await getDb().select().from(communityJoiningPayments).where(eq(communityJoiningPayments.userId, userId));
    if (!payment || payment.paidAt) return false;
    const client = stripe();
    const session = await client.checkout.sessions.retrieve(payment.checkoutId);
    return session.status === "complete" && session.payment_status === "unpaid" && await paymentRefused(client, session);
  } catch {
    return false;
  }
}

export async function beginJoiningCheckout(userId: string, locale: MembershipLocale, returnTo?: string | null, cents: number = JOINING_CENTS) {
  if (cents % 100 !== 0 || cents < MIN_PAID_JOINING_CENTS || cents > MAX_JOINING_CENTS) throw new JoiningCheckoutError("amount");
  if (!joiningCheckoutEnabled()) throw new JoiningCheckoutError("unavailable");
  return getServiceDb().transaction(async tx => {
    const [person] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
    if (!person || !eligibleForActivation(person)) throw new JoiningCheckoutError("ineligible");
    const next = onboardingReturnPath(returnTo);
    if (next && next !== person.onboardingReturnPath) {
      await tx.update(users).set({ onboardingReturnPath: next }).where(eq(users.id, userId));
    }
    const approvalAt = person.communityApprovedAt!;
    const [previous] = await tx.select().from(communityJoiningPayments).where(eq(communityJoiningPayments.userId, userId));
    if (previous?.paidAt) throw new JoiningCheckoutError("already-paid");
    const checkoutLocale = locale;
    const client = stripe();
    const taxMode = joiningTaxMode();
    if (previous) {
      const session = await client.checkout.sessions.retrieve(previous.checkoutId);
      if (session.status === "complete") {
        if (session.payment_status === "paid") throw new JoiningCheckoutError("pending");
        if (!await paymentRefused(client, session)) throw new JoiningCheckoutError("pending");
      }
      if (session.status === "open" && session.url && previous.approvalAt.getTime() === approvalAt.getTime()
        && session.amount_total === cents && session.locale === checkoutLocale && session.metadata?.joiningTaxMode === taxMode) return session.url;
      if (session.status === "open") await client.checkout.sessions.expire(session.id);
    }
    const price = await client.prices.retrieve(stripeSetting("COMMUNITY_JOINING_PRICE")!);
    if (!price.active || price.type !== "one_time" || price.currency !== "eur"
      || price.unit_amount !== JOINING_CENTS || price.tax_behavior !== "inclusive") throw new JoiningCheckoutError("unavailable");
    const key = createHash("sha256").update(JSON.stringify([userId, approvalAt.toISOString(), previous?.checkoutId ?? "", price.id, taxMode, locale, checkoutLocale, cents])).digest("hex");
    // The configured €5 price is the suggestion. Other amounts reuse its product so reports stay together.
    const lineItem = cents === JOINING_CENTS ? { price: price.id, quantity: 1 } : {
      price_data: { currency: "eur", product: typeof price.product === "string" ? price.product : price.product.id,
        unit_amount: cents, tax_behavior: "inclusive" as const },
      quantity: 1,
    };
    const session = await client.checkout.sessions.create({
      mode: "payment",
      branding_settings: { display_name: "SimbaCasa" },
      ...membershipCheckoutTax(taxMode),
      invoice_creation: { enabled: true, invoice_data: { metadata: { purpose: JOINING_PURPOSE, userId } } },
      locale: checkoutLocale,
      client_reference_id: userId,
      customer_email: person.accountEmail ?? undefined,
      metadata: { purpose: JOINING_PURPOSE, approval: approvalAt.toISOString(), joiningTaxMode: taxMode, joiningAmount: String(cents) },
      line_items: [lineItem],
      success_url: siteUrl(`/join/activate?status=return&lang=${locale}`),
      cancel_url: siteUrl(`/join/activate?status=cancelled&lang=${locale}`),
    }, { idempotencyKey: `community-joining:${key}` });
    if (!session.url) throw new JoiningCheckoutError("unavailable");
    const row = { userId, checkoutId: session.id, approvalAt };
    await tx.insert(communityJoiningPayments).values(row)
      .onConflictDoUpdate({ target: communityJoiningPayments.userId, set: row });
    return session.url;
  });
}

/** Activate an eligible applicant who chose to contribute €0. The contribution is always optional. */
export async function activateWaivedCommunityAccount(userId: string): Promise<boolean> {
  return getDb().transaction(async tx => {
    const [person] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
    if (!person || !eligibleForActivation(person)) return false;
    const now = new Date();
    await tx.update(users).set({
      communityActivatedAt: now, onboardingCompletedAt: now, updatedAt: now,
    }).where(eq(users.id, userId));
    return true;
  });
}

/** Only signed Stripe checkout events should call this function. */
export async function recordJoiningPayment(session: Stripe.Checkout.Session, paidAt: Date) {
  const userId = session.client_reference_id;
  const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
  // The chosen amount is signed into the session metadata. Older sessions without one settle at the original €7.
  const amount = session.metadata?.joiningAmount;
  const expectedAmount = amount === undefined ? LEGACY_JOINING_CENTS : Number(amount);
  // Accept in-flight checkouts created before whole-euro contributions were introduced.
  if (!Number.isInteger(expectedAmount) || (amount !== undefined
    && (expectedAmount < HISTORICAL_MIN_PAID_JOINING_CENTS || expectedAmount > MAX_JOINING_CENTS))) return null;
  if (!userId || !paymentIntentId || session.metadata?.purpose !== JOINING_PURPOSE
    || session.mode !== "payment" || session.payment_status !== "paid" || session.currency !== "eur"
    || session.amount_total !== expectedAmount) return null;
  return getDb().transaction(async tx => {
    const [person] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
    const [attempt] = await tx.select().from(communityJoiningPayments).where(eq(communityJoiningPayments.userId, userId));
    if (!person || !attempt || attempt.checkoutId !== session.id || attempt.paidAt
      || attempt.approvalAt.toISOString() !== session.metadata?.approval) return null;
    await tx.update(communityJoiningPayments).set({ paidAt, paymentIntentId }).where(eq(communityJoiningPayments.userId, userId));
    const recipient = (session.customer_details?.email ?? person.accountEmail)?.trim().toLowerCase();
    if (recipient) await tx.insert(membershipBillingMail).values({
      key: `receipt:${session.id}`, userId, kind: "receipt", periodAt: paidAt,
      payload: { ...joiningReceiptEmail(expectedAmount, paidAt), recipient, invoice: session.id },
    }).onConflictDoNothing();
    if (!eligibleForActivation(person)
      || person.communityApprovedAt?.getTime() !== attempt.approvalAt.getTime()) return null;
    await tx.update(users).set({
      communityActivatedAt: paidAt, onboardingCompletedAt: paidAt,
      updatedAt: new Date(),
    })
      .where(eq(users.id, userId));
    return userId;
  });
}
