import type Stripe from "stripe";
import { and, eq, inArray, isNull, notInArray } from "drizzle-orm";
import { getDb } from "@/db";
import { membershipBilling, membershipBillingMail } from "@/db/schema";
import { membershipPaymentsEnabled } from "./membership-contract";
import { cardExpiringEmail } from "./payment-emails";
import { stripe } from "./stripe-membership";

const NOTICE_MS = 31 * 86_400_000;

/** The card Stripe charges for the next renewal: the subscription's own, otherwise the customer's default. */
function savedCard(subscription: Stripe.Subscription) {
  const own = subscription.default_payment_method;
  const customer = subscription.customer;
  const method = own ?? (typeof customer === "string" || customer.deleted ? null : customer.invoice_settings.default_payment_method);
  if (!method || typeof method === "string" || !method.card) return null;
  // Apple Pay and Google Pay give us the date of their stand-in number, not the one on the member's card.
  if (method.card.wallet && method.card.wallet.type !== "link") return null;
  return { id: method.id, last4: method.card.last4, month: method.card.exp_month, year: method.card.exp_year };
}

/**
 * Queue one email in the last month of a saved card, if the membership renews after the card has expired.
 * An email still waiting to go out is dropped once the member has changed their card or cancelled.
 */
export async function queueCardExpiryEmails(now = new Date()) {
  if (!membershipPaymentsEnabled()) return 0;
  const db = getDb();
  const due = new Map<string, { subscriptionId: string; payload: ReturnType<typeof cardExpiringEmail>; renewsAt: Date }>();
  for await (const subscription of stripe().subscriptions.list({ status: "active", limit: 100,
    expand: ["data.default_payment_method", "data.customer.invoice_settings.default_payment_method"] })) {
    // The Stripe account also has subscriptions that aren't ours.
    if (!subscription.metadata.membershipAttempt || subscription.cancel_at || subscription.cancel_at_period_end) continue;
    const card = savedCard(subscription);
    const renewsAt = new Date((subscription.items.data[0]?.current_period_end ?? 0) * 1000);
    if (!card) continue;
    // A card works until the end of its month.
    const expiresAt = new Date(Date.UTC(card.year, card.month, 1) - 1);
    if (expiresAt <= now || expiresAt.getTime() - now.getTime() > NOTICE_MS || renewsAt <= expiresAt) continue;
    due.set(`card-expiring:${subscription.id}:${card.id}:${card.year}-${card.month}`, {
      subscriptionId: subscription.id, renewsAt, payload: cardExpiringEmail({ last4: card.last4, expiresAt, renewsAt }),
    });
  }
  await db.delete(membershipBillingMail).where(and(eq(membershipBillingMail.kind, "card-expiring"),
    isNull(membershipBillingMail.sentAt), due.size ? notInArray(membershipBillingMail.key, [...due.keys()]) : undefined));
  if (!due.size) return 0;
  const owners = new Map((await db.select({ id: membershipBilling.userId, subscriptionId: membershipBilling.subscriptionId })
    .from(membershipBilling).where(inArray(membershipBilling.subscriptionId, [...due.values()].map(card => card.subscriptionId))))
    .map(owner => [owner.subscriptionId, owner.id]));
  const rows = [...due].flatMap(([key, { subscriptionId, renewsAt, payload }]) => {
    const userId = owners.get(subscriptionId);
    return userId ? [{ key, userId, kind: "card-expiring" as const, periodAt: renewsAt, payload }] : [];
  });
  if (rows.length) await db.insert(membershipBillingMail).values(rows).onConflictDoNothing();
  return rows.length;
}
