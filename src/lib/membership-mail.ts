import { and, eq, gt, isNotNull, isNull, like, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { membershipBilling, membershipBillingMail, publishingMemberships } from "@/db/schema";
import { billingDate, contribution, MEMBERSHIP_TERMS_VERSION, membershipTestInbox, renewalGraceEnd, renewalTestEnabled, unpaidEndsAt } from "./membership-contract";
import { todayInBerlin } from "./dates";
import { siteUrl } from "./bot";

export async function sendBillingEmail(key: string, to: string, subject: string, text: string) {
  const token = process.env.RESEND_API_KEY;
  const from = process.env.MEMBERSHIP_EMAIL_FROM;
  if (!renewalTestEnabled() || !token || !from || !membershipTestInbox(to)) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "content-type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify({ from, to: [to], subject, text }),
      signal: AbortSignal.timeout(8000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export function reminderKind(now: Date, renewal: Date): "30" | "7" | null {
  const days = todayInBerlin(renewal) - todayInBerlin(now);
  return days === 30 ? "30" : days === 7 ? "7" : null;
}

export async function sendMembershipMail(now = new Date(), onlyUserId?: string) {
  if (!renewalTestEnabled() || !process.env.RESEND_API_KEY || !process.env.MEMBERSHIP_EMAIL_FROM) return 0;
  const db = getDb();
  if (!onlyUserId) {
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

  const queue = await db.select({ message: membershipBillingMail, member: membershipBilling })
    .from(membershipBillingMail).innerJoin(membershipBilling, eq(membershipBillingMail.userId, membershipBilling.userId))
    .where(and(isNull(membershipBillingMail.sentAt), onlyUserId ? eq(membershipBillingMail.userId, onlyUserId) : undefined))
    .orderBy(membershipBillingMail.periodAt).limit(onlyUserId ? 5 : 50);
  let sent = 0;
  for (const { message, member } of queue) {
    const { kind, periodAt, key } = message;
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
    const germanTerms = siteUrl("/terms?lang=de#annual-membership");
    let subject: string;
    let body: string;
    if (isReminder) {
      subject = kind === "30" ? "Another year of sharing homes together" : "Your SimbaCasa membership renews soon";
      body = `Your membership renews on ${date} at a total of ${amount}. You can change your contribution or cancel. If you’re happy with your contribution, there’s nothing you need to do.`;
    } else if (kind === "paid") {
      subject = "Thank you for supporting SimbaCasa";
      const invoiceId = key.slice("paid:".length);
      const [payment] = await db.select({ cents: publishingMemberships.amountCents }).from(publishingMemberships)
        .where(and(eq(publishingMemberships.userId, member.userId), like(publishingMemberships.externalRef, `renewal:%:${invoiceId}`)));
      const paid = contribution(payment?.cents ?? member.contributionCents, "en");
      const terms = siteUrl("/terms#annual-membership");
      body = `Your annual contribution of ${paid} from ${date} has been paid. Your contribution is billed annually. The initial term lasts twelve months and then continues until cancelled. Terms (${MEMBERSHIP_TERMS_VERSION}): ${terms}\n\nDein Jahresbeitrag von ${contribution(payment?.cents ?? member.contributionCents, "de")} ab dem ${billingDate(periodAt, "de")} wurde bezahlt. Dein Beitrag wird jährlich eingezogen. Die ersten zwölf Monate sind fest vereinbart. Danach läuft der Vertrag bis zur Kündigung weiter. AGB (${MEMBERSHIP_TERMS_VERSION}): ${germanTerms}`;
    } else if (kind === "failed" || kind === "failed-7") {
      subject = "Please check your payment method";
      const grace = billingDate(renewalGraceEnd(periodAt), "en");
      const end = billingDate(unpaidEndsAt(periodAt), "en");
      body = `Your renewal payment didn’t go through. Update your payment method from your profile. Publishing access continues until ${grace}. Without payment, the membership ends on ${end}. Your eligible live posts stay visible.`;
    } else if (kind === "ended-unpaid") {
      subject = "Your annual membership has ended";
      body = "The unpaid annual contribution has been waived. Your community account and eligible live posts remain active.";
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
