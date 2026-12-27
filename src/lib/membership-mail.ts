import { communityEmailLanguage } from "./transactional-email/language";
import type { EmailDesign, EmailScenario } from "./transactional-email/render";
import { and, eq, gt, inArray, isNotNull, isNull, lte, notInArray, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import { billingEmailDispatches, membershipBilling, membershipBillingMail, membershipScheduledChanges, publishingMemberships } from "@/db/schema";
import { invoiceFilename, invoiceForPayment, invoicePdf } from "./membership-invoice-records";
import { reportError } from "./report-error";
import { billingDate, contribution, unpaidEndsAt } from "./membership-contract";
import { LISTING_GRACE_DAYS } from "./listing-visibility-policy";
import { todayInBerlin } from "./dates";
import { siteUrl } from "./bot";
import { graceDate } from "./telegram-membership";
import { billingDispatchReady, billingEmailConfigured, billingRecipientCondition, sendBillingEmail } from "./billing-email";

export { sendBillingEmail } from "./billing-email";

export function reminderKind(now: Date, renewal: Date): "30" | "7" | null {
  const days = todayInBerlin(renewal) - todayInBerlin(now);
  return days === 30 ? "30" : days === 7 ? "7" : null;
}

/** The invoice for a payment, or nothing while Stripe doesn't have it ready. */
async function attachedInvoice(userId: string, reference: string) {
  try {
    const invoice = await invoiceForPayment(userId, reference);
    if (invoice?.status !== "paid" || !invoice.number) return;
    return { number: invoice.number, name: invoiceFilename(invoice), content: (await invoicePdf(invoice)).toString("base64") };
  } catch (error) {
    reportError(error, "Invoice for a receipt email");
  }
}

export async function sendMembershipMail(now = new Date(), onlyUserId?: string) {
  if (!billingEmailConfigured()) return 0;
  const db = getDb();
  // Stripe billing emails can accompany, but cannot replace, these notices.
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

  const dispatch = alias(billingEmailDispatches, "membership_mail_dispatch");
  const kinds: (typeof membershipBillingMail.$inferSelect)["kind"][] = [
    "contract", "refund", "cancelled", "cancellation-date", "ended-unpaid", "publishing-notice", "receipt",
    "30", "7", "failed", "failed-7",
    // Only the daily job has just checked that the card is still the saved one.
    ...(onlyUserId ? [] : ["card-expiring" as const]),
  ];
  const queue = await db.select({ message: membershipBillingMail, member: membershipBilling, scheduled: membershipScheduledChanges, dispatchState: dispatch.state })
    .from(membershipBillingMail).leftJoin(membershipBilling, eq(membershipBillingMail.userId, membershipBilling.userId))
    .leftJoin(membershipScheduledChanges, and(eq(membershipScheduledChanges.userId, membershipBilling.userId),
      eq(membershipScheduledChanges.subscriptionId, membershipBilling.subscriptionId),
      eq(membershipScheduledChanges.effectiveAt, membershipBillingMail.periodAt)))
    .leftJoin(dispatch, eq(dispatch.key, membershipBillingMail.key))
    .where(and(isNull(membershipBillingMail.sentAt), inArray(membershipBillingMail.kind, kinds),
      onlyUserId ? eq(membershipBillingMail.userId, onlyUserId) : undefined,
      or(isNotNull(membershipBillingMail.payload),
        notInArray(membershipBillingMail.kind, ["contract", "refund", "cancellation-date", "publishing-notice", "receipt", "card-expiring"])),
      billingRecipientCondition(sql`lower(coalesce(${membershipBillingMail.payload}->>'recipient', ${membershipBilling.email}))`),
      or(isNull(dispatch.key), billingDispatchReady(dispatch, now))))
    .orderBy(membershipBillingMail.periodAt).limit(onlyUserId ? 5 : 50);
  let sent = 0;
  for (const { message, member, scheduled, dispatchState } of queue) {
    const { kind, periodAt, key, payload } = message;
    const locale = communityEmailLanguage;
    const manage = siteUrl("/profile/membership");
    const scenario: EmailScenario | undefined = ({
      contract: "membership-contract", refund: "refund-confirmed", cancelled: "cancellation-confirmed",
      "cancellation-date": "cancellation-confirmed", "ended-unpaid": "unpaid-ended",
      "30": "renewal-reminder-30", "7": "renewal-reminder-7", failed: "payment-failed", "failed-7": "payment-failed-reminder",
    } as Partial<Record<typeof kind, EmailScenario>>)[kind];
    const design: EmailDesign | undefined = scenario ? { scenario, locale, actionUrl: manage } : undefined;
    if (kind === "publishing-notice" && dispatchState !== "accepted") {
      if (/^launch-transition:.*:before:/.test(key) && todayInBerlin(periodAt) <= todayInBerlin(now)) {
        await db.delete(membershipBillingMail).where(eq(membershipBillingMail.key, key));
        continue;
      }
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
    const isReminder = kind === "30" || kind === "7";
    if (dispatchState !== "accepted" && ((isReminder && (member?.cancelAt || member?.status !== "active" || member?.renewalAt?.getTime() !== periodAt.getTime()
      || periodAt <= now || (kind === "30" && todayInBerlin(periodAt) - todayInBerlin(now) <= 7)))
      || ((kind === "failed" || kind === "failed-7") && (!member?.failedInvoiceId || key !== `${kind}:${member.failedInvoiceId}` || member.failedPeriodAt?.getTime() !== periodAt.getTime()))
      || (kind === "failed-7" && (!member?.graceUntil || member?.graceUntil <= now)))) {
      await db.delete(membershipBillingMail).where(eq(membershipBillingMail.key, key));
      continue;
    }
    if (payload) {
      const recipient = payload.recipient || member?.email;
      let { text } = payload;
      let layout = payload.design ?? design;
      let invoice: Awaited<ReturnType<typeof attachedInvoice>>;
      if (payload.invoice && dispatchState !== "accepted") {
        invoice = await attachedInvoice(message.userId, payload.invoice);
        // A receipt is there to bring the invoice. The others are urgent, and the invoice is also on the membership page.
        if (!invoice && kind === "receipt") continue;
        const de = layout?.scenario === "membership-contract" && layout.locale === "de";
        const line = invoice ? (de ? `Deine Rechnung ${invoice.number} ist angehängt.` : `Your invoice ${invoice.number} is attached.`)
          : de ? "Deine Rechnung findest du unter „Meine Mitgliedschaft“." : "You can download your invoice under My membership.";
        // Above the closing link, if there is one.
        text = text.replace(/(\n\nhttps?:\S+)?$/, (link: string) => `\n\n${line}${link}`);
        if (layout?.summary) layout = { ...layout, summary: [...layout.summary, { label: de ? "Rechnung" : "Invoice",
          value: invoice ? `${invoice.number} (${de ? "angehängt" : "attached"})` : de ? "Unter „Meine Mitgliedschaft“" : "Under My membership" }] };
      }
      if (recipient && await sendBillingEmail(key, recipient, payload.subject, text, layout,
        invoice && { name: invoice.name, content: invoice.content })) {
        await db.update(membershipBillingMail).set({ sentAt: now }).where(eq(membershipBillingMail.key, key));
        sent++;
      }
      continue;
    }
    if (!member || kind === "contract" || kind === "refund" || kind === "cancellation-date" || kind === "publishing-notice"
      || kind === "receipt" || kind === "card-expiring") continue;
    const edition = (locale: "en" | "de") => {
      const language = locale === "de" ? "?lang=de" : "";
      const actionUrl = siteUrl(`/profile/membership${language}`);
      const cancel = siteUrl(`/membership/cancel${language}`);
      const date = billingDate(periodAt, locale);
      const amount = contribution(scheduled?.contributionCents ?? member.contributionCents, locale);
      let body: string;
      if (isReminder) {
        const annual = (scheduled?.billingInterval ?? member.billingInterval) === "year";
        const de = locale === "de";
        body = de
          ? `Deine Mitgliedschaft verlängert sich am ${date}. Dein ${annual ? "Jahresbeitrag" : "Monatsbeitrag"} beträgt ${amount}. Du kannst deinen Beitrag ändern oder kündigen. Wenn alles passt, brauchst du nichts zu tun.`
          : `Your membership renews on ${date}. Your ${annual ? "annual" : "monthly"} contribution is ${amount}. You can change your contribution or cancel. If you’re happy with your contribution, there’s nothing you need to do.`;
      } else if (kind === "failed" || kind === "failed-7") {
        // Posts go offline a week after the paid period ends, which is also when the reminder goes out.
        const postsEnd = billingDate(graceDate(periodAt), locale);
        const end = billingDate(unpaidEndsAt(periodAt), locale);
        body = locale === "de"
          ? (kind === "failed"
            ? `Die Zahlung für deine Mitgliedschaft hat nicht geklappt. Bitte prüfe deine Zahlungsdaten. Deine bezahlten Beiträge bleiben bis zum ${postsEnd} online. Neue Beiträge kannst du wieder veröffentlichen, sobald die Zahlung eingegangen ist.`
            : `Deine Zahlung steht noch aus. Deine bezahlten Beiträge sind deshalb jetzt offline. Wir haben sie für dich gespeichert. Prüfe bitte deine Zahlungsdaten. Sobald die Zahlung eingegangen ist, gehen sie wieder online, wenn die Termine noch passen.`)
            + `\n\nBleibt die Zahlung bis zum ${end} aus, endet deine Mitgliedschaft und du musst nichts mehr zahlen. Du bleibst Teil unserer Community.`
          : (kind === "failed"
            ? `Your renewal payment didn’t go through. Please check your payment details. Your paid posts stay online until ${postsEnd}. You can publish new posts again once the payment goes through.`
            : `We still haven’t received your renewal payment, so your paid posts are now offline. They’re saved for you. Please check your payment details. Once the payment goes through, your posts go back online if the dates still work.`)
            + `\n\nIf the payment still hasn’t gone through by ${end}, your membership ends and there’s nothing left to pay. You’re still part of the community.`;
      } else if (kind === "ended-unpaid") {
        body = locale === "de" ? "Deine Verlängerungszahlung ist nicht eingegangen. Deine Mitgliedschaft ist deshalb beendet und du musst nichts mehr zahlen. Du bleibst Teil unserer Community. Beiträge aus der kostenlosen Startphase bleiben online."
          : "Your renewal payment didn’t go through, so your membership has ended. There’s nothing left to pay. You’re still part of the community, and posts from our free launch stay online.";
      } else {
        body = locale === "de"
          ? `Deine Mitgliedschaft endet am ${date}. Du bleibst Teil unserer Community.`
          : `Your membership ends on ${date}. You’re still part of the community.`;
      }
      return { text: `${body}\n\n${actionUrl}${isReminder ? `\n${cancel}` : kind === "failed" || kind === "failed-7" ? `\n${locale === "de" ? "Vertrag kündigen" : "Cancel your contract"}: ${cancel}` : ""}`, actionUrl };
    };
    const variant = edition(locale);
    const finalDesign = design && { ...design, actionUrl: variant.actionUrl,
      ...(isReminder || kind === "failed" || kind === "failed-7" || kind === "ended-unpaid" || kind === "cancelled"
        ? { delivery: { en: variant, de: edition("de") } } : {}) };
    if (await sendBillingEmail(key, member.email, "An update about your membership", variant.text, finalDesign)) {
      await db.update(membershipBillingMail).set({ sentAt: now }).where(eq(membershipBillingMail.key, key));
      sent++;
    }
  }
  return sent;
}
