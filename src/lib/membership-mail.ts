import { and, eq, gt, inArray, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import { billingEmailDispatches, membershipBilling, membershipBillingMail } from "@/db/schema";
import { billingDate, contribution, membershipTestEmails, renewalGraceEnd, unpaidEndsAt } from "./membership-contract";
import { todayInBerlin } from "./dates";
import { siteUrl } from "./bot";
import { billingDispatchReady, billingEmailConfigured, sendBillingEmail } from "./billing-email";

export { sendBillingEmail } from "./billing-email";

export function reminderKind(now: Date, renewal: Date): "30" | "7" | null {
  const days = todayInBerlin(renewal) - todayInBerlin(now);
  return days === 30 ? "30" : days === 7 ? "7" : null;
}

export async function sendMembershipMail(now = new Date(), onlyUserId?: string) {
  if (!billingEmailConfigured()) return 0;
  const db = getDb();
  // Existing membership terms promise specific renewal and grace-period notices.
  // Delegate them only after the Stripe configuration has been confirmed to cover them.
  const stripePaymentNotices = process.env.STRIPE_MEMBERSHIP_PAYMENT_NOTICES === "1";
  if (!onlyUserId && !stripePaymentNotices) {
    const failed = await db.select().from(membershipBilling).where(and(
      isNotNull(membershipBilling.failedInvoiceId),
      lte(membershipBilling.failedPeriodAt, new Date(now.getTime() - 7 * 86_400_000)),
      gt(membershipBilling.graceUntil, now)));
    for (const row of failed) {
      if (!row.failedPeriodAt || !row.failedInvoiceId) continue;
      await db.insert(membershipBillingMail).values({
        key: `failed-7:${row.failedInvoiceId}`, userId: row.userId, kind: "failed-7", periodAt: row.failedPeriodAt,
      }).onConflictDoNothing();
    }
    const renewals = await db.select().from(membershipBilling)
      .where(and(eq(membershipBilling.status, "active"), isNull(membershipBilling.cancelAt),
        gt(membershipBilling.renewalAt, now), lte(membershipBilling.renewalAt, new Date(now.getTime() + 31 * 86_400_000))));
    for (const row of renewals) {
      if (!row.renewalAt || !row.subscriptionId) continue;
      const kind = reminderKind(now, row.renewalAt);
      if (kind) await db.insert(membershipBillingMail).values({
        key: `reminder:${row.subscriptionId}:${row.renewalAt.toISOString()}:${kind}`,
        userId: row.userId, kind, periodAt: row.renewalAt,
      }).onConflictDoNothing();
    }
  }

  const dispatch = alias(billingEmailDispatches, "membership_mail_dispatch");
  const kinds: (typeof membershipBillingMail.$inferSelect)["kind"][] = ["contract", "refund", "cancelled", "cancellation-date", "ended-unpaid"];
  if (!stripePaymentNotices) kinds.push("30", "7", "failed", "failed-7");
  const queue = await db.select({ message: membershipBillingMail, member: membershipBilling })
    .from(membershipBillingMail).leftJoin(membershipBilling, eq(membershipBillingMail.userId, membershipBilling.userId))
    .leftJoin(dispatch, eq(dispatch.key, membershipBillingMail.key))
    .where(and(isNull(membershipBillingMail.sentAt), inArray(membershipBillingMail.kind, kinds),
      onlyUserId ? eq(membershipBillingMail.userId, onlyUserId) : undefined,
      inArray(sql`lower(coalesce(${membershipBillingMail.payload}->>'recipient', ${membershipBilling.email}))`, membershipTestEmails()),
      or(isNull(dispatch.key), billingDispatchReady(dispatch, now))))
    .orderBy(membershipBillingMail.periodAt).limit(onlyUserId ? 5 : 50);
  let sent = 0;
  for (const { message, member } of queue) {
    const { kind, periodAt, key, payload } = message;
    if (payload) {
      const recipient = payload.recipient || member?.email;
      if (recipient && await sendBillingEmail(key, recipient, payload.subject, payload.text)) {
        await db.update(membershipBillingMail).set({ sentAt: now }).where(eq(membershipBillingMail.key, key));
        sent++;
      }
      continue;
    }
    if (!member) continue;
    const isReminder = kind === "30" || kind === "7";
    if ((isReminder && (member.cancelAt || member.status !== "active" || member.renewalAt?.getTime() !== periodAt.getTime()
      || periodAt <= now || (kind === "30" && todayInBerlin(periodAt) - todayInBerlin(now) <= 7)))
      || ((kind === "failed" || kind === "failed-7") && (!member.failedInvoiceId || member.failedPeriodAt?.getTime() !== periodAt.getTime()))
      || (kind === "failed-7" && (!member.graceUntil || member.graceUntil <= now))) {
      await db.delete(membershipBillingMail).where(eq(membershipBillingMail.key, key));
      continue;
    }
    const date = billingDate(periodAt, "en");
    const amount = contribution(member.contributionCents, "en");
    const manage = siteUrl("/profile/membership");
    const cancel = siteUrl("/membership/cancel");
    let subject: string;
    let body: string;
    if (isReminder) {
      subject = "Your SimbaCasa membership renews soon";
      body = `Your membership renews on ${date} at a total of ${amount}. You can change your contribution or cancel. If you’re happy with your contribution, there’s nothing you need to do.`;
    } else if (kind === "failed" || kind === "failed-7") {
      subject = "Please check your payment method";
      const grace = billingDate(new Date(periodAt.getTime() + 7 * 86_400_000), "en");
      const end = billingDate(unpaidEndsAt(periodAt), "en");
      body = `Your renewal payment didn’t go through. Update your payment method from your profile. New posts require a confirmed payment. Existing eligible paid posts remain visible until ${grace}. If the renewal remains unpaid, the pending charge is closed on ${end}. Your verified community access stays active.`;
    } else if (kind === "ended-unpaid") {
      subject = "Your membership has ended";
      body = "The unpaid contribution has been waived. Your community account remains active. Protected free-launch posts stay eligible for discovery.";
    } else {
      subject = "Membership cancellation confirmation";
      body = `Your membership ends on ${date}. Your community account stays active.\n\nDeine Mitgliedschaft endet am ${billingDate(periodAt, "de")}. Dein Konto bleibt bestehen.`;
    }
    if (await sendBillingEmail(key, member.email, subject, `${body}\n\n${manage}\n${cancel}`)) {
      await db.update(membershipBillingMail).set({ sentAt: now }).where(eq(membershipBillingMail.key, key));
      sent++;
    }
  }
  return sent;
}
