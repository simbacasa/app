import { memberEmailLanguage } from "./transactional-email/language";
import type { EmailDesign, EmailScenario } from "./transactional-email/render";
import { and, eq, gt, inArray, isNotNull, isNull, lte, notInArray, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import { billingEmailDispatches, membershipBilling, membershipBillingMail, membershipScheduledChanges, publishingMemberships, users } from "@/db/schema";
import { billingDate, contribution, membershipTestEmails, renewalGraceEnd, unpaidEndsAt } from "./membership-contract";
import { LISTING_GRACE_DAYS } from "./listing-visibility-policy";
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
  const kinds: (typeof membershipBillingMail.$inferSelect)["kind"][] = ["contract", "refund", "cancelled", "cancellation-date", "ended-unpaid", "publishing-notice"];
  if (!stripePaymentNotices) kinds.push("30", "7", "failed", "failed-7");
  const queue = await db.select({ message: membershipBillingMail, member: membershipBilling, scheduled: membershipScheduledChanges, preference: users.websiteLanguage, dispatchState: dispatch.state })
    .from(membershipBillingMail).leftJoin(membershipBilling, eq(membershipBillingMail.userId, membershipBilling.userId))
    .leftJoin(membershipScheduledChanges, and(eq(membershipScheduledChanges.userId, membershipBilling.userId),
      eq(membershipScheduledChanges.subscriptionId, membershipBilling.subscriptionId),
      eq(membershipScheduledChanges.effectiveAt, membershipBillingMail.periodAt)))
    .leftJoin(users, eq(users.id, membershipBillingMail.userId))
    .leftJoin(dispatch, eq(dispatch.key, membershipBillingMail.key))
    .where(and(isNull(membershipBillingMail.sentAt), inArray(membershipBillingMail.kind, kinds),
      onlyUserId ? eq(membershipBillingMail.userId, onlyUserId) : undefined,
      or(isNotNull(membershipBillingMail.payload),
        notInArray(membershipBillingMail.kind, ["contract", "refund", "cancellation-date", "publishing-notice"])),
      inArray(sql`lower(coalesce(${membershipBillingMail.payload}->>'recipient', ${membershipBilling.email}))`, membershipTestEmails()),
      or(isNull(dispatch.key), billingDispatchReady(dispatch, now))))
    .orderBy(membershipBillingMail.periodAt).limit(onlyUserId ? 5 : 50);
  let sent = 0;
  for (const { message, member, scheduled, preference, dispatchState } of queue) {
    const { kind, periodAt, key, payload } = message;
    const locale = memberEmailLanguage(preference);
    const manage = siteUrl(locale === "de" ? "/profile/membership?lang=de" : "/profile/membership");
    const cancel = siteUrl(locale === "de" ? "/membership/cancel?lang=de" : "/membership/cancel");
    const scenario: EmailScenario | undefined = ({
      contract: "membership-contract", refund: "refund-confirmed", cancelled: "cancellation-confirmed",
      "cancellation-date": "cancellation-confirmed", "ended-unpaid": "unpaid-ended",
      "30": "renewal-reminder-30", "7": "renewal-reminder-7", failed: "payment-failed", "failed-7": "payment-failed-reminder",
    } as Partial<Record<typeof kind, EmailScenario>>)[kind];
    const design: EmailDesign | undefined = scenario ? { scenario, locale, actionUrl: manage } : undefined;
    if (kind === "publishing-notice" && dispatchState !== "accepted") {
      const warning = /^membership-(ending|ended|grace-reminder):(\d+)$/.exec(key);
      if (warning) {
        const [period] = await db.select({ endsAt: publishingMemberships.endsAt }).from(publishingMemberships)
          .where(and(eq(publishingMemberships.id, Number(warning[2])), eq(publishingMemberships.userId, message.userId)));
        const dayMs = 86_400_000;
        const deadline = period && new Date(period.endsAt.getTime()
          + (warning[1] === "ending" ? 0 : (LISTING_GRACE_DAYS - 1) * dayMs));
        const [newer] = period ? await db.select({ id: publishingMemberships.id }).from(publishingMemberships)
          .where(and(eq(publishingMemberships.userId, message.userId), gt(publishingMemberships.endsAt, period.endsAt))).limit(1) : [];
        if (!deadline || deadline <= now || newer) {
          await db.delete(membershipBillingMail).where(eq(membershipBillingMail.key, key));
          continue;
        }
      }
    }
    if (payload) {
      const recipient = payload.recipient || member?.email;
      if (recipient && await sendBillingEmail(key, recipient, payload.subject, payload.text, payload.design ?? design)) {
        await db.update(membershipBillingMail).set({ sentAt: now }).where(eq(membershipBillingMail.key, key));
        sent++;
      }
      continue;
    }
    if (!member || kind === "contract" || kind === "refund" || kind === "cancellation-date" || kind === "publishing-notice") continue;
    const isReminder = kind === "30" || kind === "7";
    if ((isReminder && (member.cancelAt || member.status !== "active" || member.renewalAt?.getTime() !== periodAt.getTime()
      || periodAt <= now || (kind === "30" && todayInBerlin(periodAt) - todayInBerlin(now) <= 7)))
      || ((kind === "failed" || kind === "failed-7") && (!member.failedInvoiceId || member.failedPeriodAt?.getTime() !== periodAt.getTime()))
      || (kind === "failed-7" && (!member.graceUntil || member.graceUntil <= now))) {
      await db.delete(membershipBillingMail).where(eq(membershipBillingMail.key, key));
      continue;
    }
    const date = billingDate(periodAt, "en");
    const amount = contribution(scheduled?.contributionCents ?? member.contributionCents, locale);
    let subject: string;
    let body: string;
    if (isReminder) {
      const annual = (scheduled?.billingInterval ?? member.billingInterval) === "year";
      const de = locale === "de";
      subject = de ? "Deine SimbaCasa-Mitgliedschaft verlängert sich bald" : "Your SimbaCasa membership renews soon";
      body = de
        ? `Deine Mitgliedschaft zum Veröffentlichen verlängert sich am ${billingDate(periodAt, "de")}. Dein ${annual ? "Jahresbeitrag" : "Monatsbeitrag"} beträgt ${amount}. Du kannst deinen Beitrag ändern oder kündigen. Wenn alles passt, brauchst du nichts zu tun.`
        : `Your publishing membership renews on ${date}. Your ${annual ? "annual" : "monthly"} contribution is ${amount}. You can change your contribution or cancel. If you’re happy with your contribution, there’s nothing you need to do.`;
    } else if (kind === "failed" || kind === "failed-7") {
      subject = locale === "de" ? "Bitte prüfe deine Zahlungsdaten" : "Please check your payment details";
      const graceUntil = member.graceUntil ?? renewalGraceEnd(periodAt);
      const grace = billingDate(graceUntil, "en");
      const end = billingDate(unpaidEndsAt(periodAt), "en");
      if (locale === "de") {
        const graceDe = billingDate(graceUntil, locale);
        const endDe = billingDate(unpaidEndsAt(periodAt), locale);
        body = `${kind === "failed-7" ? "Deine Zahlung steht noch aus." : "Die Zahlung für deine Mitgliedschaft hat nicht geklappt."} Bitte prüfe deine Zahlungsdaten in deiner Mitgliedschaft. Für neue Beiträge brauchst du eine bestätigte Zahlung. Berechtigte bezahlte Beiträge bleiben bis zum ${graceDe} sichtbar. Falls die Zahlung ausbleibt, endet der offene Zahlungsvorgang am ${endDe}. Du bleibst Teil unserer Community.`;
      } else body = `${kind === "failed-7" ? "Your renewal payment is still outstanding." : "Your renewal payment didn’t go through."} Update your payment method from your profile. New posts require a confirmed payment. Existing eligible paid posts remain visible until ${grace}. If the renewal remains unpaid, the pending charge is closed on ${end}. Your verified community access stays active.`;
    } else if (kind === "ended-unpaid") {
      subject = locale === "de" ? "Deine Mitgliedschaft zum Veröffentlichen ist beendet" : "Your publishing membership has ended";
      body = locale === "de" ? "Der offene Beitrag wurde erlassen. Dein Community-Konto bleibt aktiv. Geschützte Beiträge aus der Startphase bleiben sichtbar, solange sie die üblichen Voraussetzungen erfüllen."
        : "The unpaid contribution has been waived. Your community account remains active. Protected free-launch posts stay eligible for discovery.";
    } else {
      subject = locale === "de" ? "Deine Kündigung ist bestätigt" : "Membership cancellation confirmation";
      body = locale === "de"
        ? `Deine Mitgliedschaft zum Veröffentlichen endet am ${billingDate(periodAt, locale)}. Dein Community-Konto bleibt aktiv.`
        : `Your publishing membership ends on ${date}. Your community account stays active.`;
    }
    if (await sendBillingEmail(key, member.email, subject, `${body}\n\n${manage}\n${cancel}`, design)) {
      await db.update(membershipBillingMail).set({ sentAt: now }).where(eq(membershipBillingMail.key, key));
      sent++;
    }
  }
  return sent;
}
