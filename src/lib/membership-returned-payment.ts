import type Stripe from "stripe";
import { and, desc, eq, gte, like, sql } from "drizzle-orm";
import { getDb, getServiceDb } from "@/db";
import { membershipBillingEvents, membershipBillingMail, publishingMemberships, users } from "@/db/schema";
import { stopMembership } from "./member-removal";
import { billingDate, membershipPaymentsEnabled } from "./membership-contract";
import { billingFor, billingLock } from "./membership-renewal";
import { stripe } from "./stripe-membership";
import { affectedPaidPosts, graceDate } from "./telegram-membership";
import type { EmailDesign } from "./transactional-email/render";
import { siteUrl } from "./bot";

const RETURNED = "payment-returned";
const SHOWN_DAYS = 14;

/** The bank only asks a question ("warning"), or the money never left us. */
const moneyStays = (status: string) => status.startsWith("warning_") || status === "prevented" || status === "won";

export function returnedPaymentEmail(ended: Date, paidPosts: number) {
  const text = [
    `Your bank returned your membership payment to you, so your paid membership ended on ${billingDate(ended, "en")}. We won’t take any further payments.`,
    ...(paidPosts > 0 ? ["", `Your paid posts stay online until ${billingDate(graceDate(ended), "en")}.`] : []),
    "", "You’re still part of the community and your account stays as it is. You can start a new membership whenever you like.",
    "", "Was this a mistake? Write to hello@simbacasa.com and we’ll sort it out together.",
  ].join("\n");
  const design: EmailDesign = { scenario: "payment-returned", locale: "en", actionUrl: siteUrl("/profile/membership") };
  return { subject: "Your SimbaCasa membership has ended", text, design };
}

/**
 * A member's bank took a membership payment back. The paid membership ends now, without a refund and
 * without a renewal. The account stays. Returns the member if an email is waiting for them.
 *
 * Stripe can report the same dispute more than once, and also disputes about payments that aren't memberships.
 */
export async function endMembershipAfterReturnedPayment(dispute: Stripe.Dispute) {
  if (!membershipPaymentsEnabled() || moneyStays(dispute.status)) return;
  const intent = typeof dispute.payment_intent === "string" ? dispute.payment_intent : dispute.payment_intent?.id;
  if (!intent) return;
  const { data: [payment] } = await stripe().invoicePayments.list({ payment: { type: "payment_intent", payment_intent: intent }, limit: 1 });
  const invoiceId = typeof payment?.invoice === "string" ? payment.invoice : payment?.invoice?.id;
  if (!invoiceId || !/^in_[A-Za-z0-9]+$/.test(invoiceId)) return;
  const paidFor = and(eq(publishingMemberships.source, "payment"),
    like(publishingMemberships.externalRef, `renewal:%:${invoiceId.replace("_", "\\_")}`));
  const [owner] = await getDb().select({ userId: publishingMemberships.userId }).from(publishingMemberships).where(paidFor).limit(1);
  if (!owner) return;
  const { userId } = owner;

  return getServiceDb().transaction(async tx => {
    await billingLock(tx, userId);
    const key = `${RETURNED}:${dispute.id}`;
    const [seen] = await tx.select({ key: membershipBillingEvents.key }).from(membershipBillingEvents).where(eq(membershipBillingEvents.key, key));
    if (seen) return;
    const [period] = await tx.select().from(publishingMemberships).where(and(paidFor, eq(publishingMemberships.userId, userId)));
    const row = await billingFor(userId, tx);
    const subscriptionId = period?.externalRef?.split(":")[1];
    // Stripe can be set to cancel by itself on a dispute, so the paid time may have ended moments ago.
    const endedNow = Boolean(period && row && row.subscriptionId === subscriptionId && row.status !== "withdrawn"
      && period.endsAt.getTime() >= dispute.created * 1000);
    if (row && subscriptionId && endedNow) {
      const ended = await stopMembership(tx, row, subscriptionId);
      if (row.email) await tx.insert(membershipBillingMail).values({
        key, userId, kind: "publishing-notice", periodAt: ended,
        payload: { ...returnedPaymentEmail(ended, await affectedPaidPosts(userId, ended)), recipient: row.email },
      }).onConflictDoNothing();
    }
    await tx.insert(membershipBillingEvents).values({
      key, userId, kind: RETURNED, details: { cents: dispute.amount, invoiceId, subscriptionId, reason: dispute.reason, endedNow },
    });
    return endedNow ? userId : undefined;
  });
}

/** For the HQ overview, so both owners see it without having to tick anything off. */
export async function recentReturnedPayments(now = new Date()) {
  return getDb().select({
    key: membershipBillingEvents.key, userId: users.id, name: users.name,
    cents: sql<number>`(${membershipBillingEvents.details}->>'cents')::int`,
    endedNow: sql<boolean>`(${membershipBillingEvents.details}->>'endedNow')::boolean`,
    /** They have joined again since. */
    activeAgain: sql<boolean>`exists (select 1 from publishing_memberships p where p.user_id = ${users.id}
      and p.source = 'payment' and p.starts_at <= now() and p.ends_at > now())`,
  }).from(membershipBillingEvents).innerJoin(users, eq(users.id, membershipBillingEvents.userId))
    .where(and(eq(membershipBillingEvents.kind, RETURNED),
      gte(membershipBillingEvents.createdAt, new Date(now.getTime() - SHOWN_DAYS * 86_400_000))))
    .orderBy(desc(membershipBillingEvents.createdAt)).limit(20);
}
