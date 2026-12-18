import { memberEmailLanguage } from "./transactional-email/language";
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import type Stripe from "stripe";
import { getDb } from "@/db";
import { communityJoiningPayments, users } from "@/db/schema";
import { siteUrl } from "./bot";
import { eligibleForActivation, JOINING_CENTS, launchWaiverAt } from "./community-activation-policy";
import type { MembershipLocale } from "./membership-contract";
import { onboardingReturnPath } from "./onboarding-return";
import { joiningTaxMode, membershipCheckoutTax } from "./membership-tax";
import { stripe } from "./stripe-membership";

export { JOINING_CENTS } from "./community-activation-policy";
const LEGACY_JOINING_CENTS = 700;
export const JOINING_PURPOSE = "community-joining";

export function joiningCheckoutEnabled(env = process.env) {
  return env.VERCEL_ENV !== "production" && env.APP_ENV !== "production"
    && env.COMMUNITY_JOINING_TEST === "1" && /^(sk|rk)_test_/.test(env.STRIPE_SECRET_KEY ?? "")
    && Boolean(env.STRIPE_WEBHOOK_SECRET && env.STRIPE_COMMUNITY_JOINING_PRICE);
}

export class JoiningCheckoutError extends Error {}

/** Stripe can't charge less than €0.50, so a paid contribution is €0.50 to €5. €0 joins without checkout. */
export const MIN_PAID_JOINING_CENTS = 50;

/** Parse a euro amount such as "5", "2.50" or "2,50" into cents, or null when it isn't one. */
export function parseJoiningAmount(value: unknown): number | null {
  const text = typeof value === "string" ? value.trim().replace(",", ".") : "";
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(text)) return null;
  const cents = Math.round(Number(text) * 100);
  return cents <= JOINING_CENTS ? cents : null;
}

function validPaidAmount(cents: number) {
  return Number.isInteger(cents) && cents >= MIN_PAID_JOINING_CENTS && cents <= JOINING_CENTS;
}

export async function beginJoiningCheckout(userId: string, locale: MembershipLocale, returnTo?: string | null, cents: number = JOINING_CENTS) {
  if (!validPaidAmount(cents)) throw new JoiningCheckoutError("amount");
  if (!joiningCheckoutEnabled()) throw new JoiningCheckoutError("unavailable");
  return getDb().transaction(async tx => {
    const [person] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
    if (!person || !eligibleForActivation(person)) throw new JoiningCheckoutError("ineligible");
    const next = onboardingReturnPath(returnTo);
    if (next && next !== person.onboardingReturnPath) {
      await tx.update(users).set({ onboardingReturnPath: next }).where(eq(users.id, userId));
    }
    const approvalAt = person.communityApprovedAt!;
    const [previous] = await tx.select().from(communityJoiningPayments).where(eq(communityJoiningPayments.userId, userId));
    if (previous?.paidAt) throw new JoiningCheckoutError("already-paid");
    const checkoutLocale = memberEmailLanguage(person.websiteLanguage);
    const client = stripe();
    const taxMode = joiningTaxMode();
    if (previous) {
      const session = await client.checkout.sessions.retrieve(previous.checkoutId);
      if (session.status === "complete") {
        if (session.payment_status === "paid") throw new JoiningCheckoutError("pending");
        const intentId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
        const intent = intentId ? await client.paymentIntents.retrieve(intentId) : null;
        if (!intent || !["canceled", "requires_payment_method"].includes(intent.status)) throw new JoiningCheckoutError("pending");
      }
      if (session.status === "open" && session.url && previous.approvalAt.getTime() === approvalAt.getTime()
        && session.amount_total === cents && session.locale === checkoutLocale && session.metadata?.joiningTaxMode === taxMode) return session.url;
      if (session.status === "open") await client.checkout.sessions.expire(session.id);
    }
    const price = await client.prices.retrieve(process.env.STRIPE_COMMUNITY_JOINING_PRICE!);
    if (!price.active || price.livemode || price.type !== "one_time" || price.currency !== "eur"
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
      ...membershipCheckoutTax(taxMode),
      invoice_creation: { enabled: true, invoice_data: { metadata: { purpose: JOINING_PURPOSE } } },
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
      communityLaunchWaivedAt: launchWaiverAt(person), communityActivatedAt: now, onboardingCompletedAt: now, updatedAt: now,
    }).where(eq(users.id, userId));
    return true;
  });
}

/** Only signed Stripe checkout events should call this function. */
export async function recordJoiningPayment(session: Stripe.Checkout.Session, paidAt: Date) {
  const userId = session.client_reference_id;
  const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
  // The chosen amount is signed into the session metadata. Older sessions without one settle at the original €7.
  const chosen = Number(session.metadata?.joiningAmount);
  const expectedAmount = session.metadata?.joiningAmount && validPaidAmount(chosen) ? chosen : LEGACY_JOINING_CENTS;
  if (!userId || !paymentIntentId || session.livemode || session.metadata?.purpose !== JOINING_PURPOSE
    || session.mode !== "payment" || session.payment_status !== "paid" || session.currency !== "eur"
    || session.amount_total !== expectedAmount) return null;
  return getDb().transaction(async tx => {
    const [person] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
    const [attempt] = await tx.select().from(communityJoiningPayments).where(eq(communityJoiningPayments.userId, userId));
    if (!person || !attempt || attempt.checkoutId !== session.id || attempt.paidAt
      || attempt.approvalAt.toISOString() !== session.metadata?.approval) return null;
    await tx.update(communityJoiningPayments).set({ paidAt, paymentIntentId }).where(eq(communityJoiningPayments.userId, userId));
    if (!eligibleForActivation(person)
      || person.communityApprovedAt?.getTime() !== attempt.approvalAt.getTime()) return null;
    await tx.update(users).set({
      communityActivatedAt: paidAt, onboardingCompletedAt: paidAt,
      communityLaunchWaivedAt: launchWaiverAt(person), updatedAt: new Date(),
    })
      .where(eq(users.id, userId));
    return userId;
  });
}
