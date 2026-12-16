import type { EmailDesign } from "./transactional-email/render";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { membershipBillingMail } from "@/db/schema";
import type { Executor } from "./post-limits";
import { billingDate, contribution, type MembershipLocale } from "./membership-contract";
import { siteUrl } from "./bot";

export function membershipContractEmail({ locale, reference, version, terms, amountCents, interval, startsAt, renewsAt }: {
  locale: MembershipLocale; reference: string; version: string; terms: string;
  amountCents: number; interval: "month" | "year"; startsAt: Date; renewsAt: Date;
}) {
  const de = locale === "de";
  const amount = contribution(amountCents, locale);
  return {
    design: { scenario: "membership-contract", locale, actionUrl: siteUrl(de ? "/profile/membership?lang=de" : "/profile/membership"), summary: [
      { label: interval === "year" ? (de ? "Jahresbeitrag inkl. Steuern" : "Annual contribution incl. tax") : (de ? "Monatsbeitrag inkl. Steuern" : "Monthly contribution incl. tax"), value: amount },
      { label: de ? "Beginn" : "Membership starts", value: billingDate(startsAt, locale) },
      { label: de ? "Erste Verlängerung" : "First renewal", value: billingDate(renewsAt, locale) },
      { label: de ? "Vertragsreferenz" : "Contract reference", value: reference },
      { label: de ? "Bedingungen" : "Terms version", value: version },
    ] } satisfies EmailDesign,
    subject: de ? "Bestätigung deiner SimbaCasa-Mitgliedschaft" : "Your SimbaCasa membership contract",
    text: [
      de ? "Bestätigung deiner Mitgliedschaft" : "Confirmation of your membership",
      `${de ? "Vertragsreferenz" : "Contract reference"}: ${reference}`,
      `${de ? "Bedingungen" : "Terms version"}: ${version}`,
      `${interval === "year" ? (de ? "Jahresbeitrag inklusive Steuern" : "Annual contribution including tax")
        : (de ? "Monatsbeitrag inklusive Steuern" : "Monthly contribution including tax")}: ${amount}`,
      `${de ? "Beginn" : "Membership starts"}: ${billingDate(startsAt, locale)}`,
      `${de ? "Erste Verlängerung" : "First renewal"}: ${billingDate(renewsAt, locale)}`,
      "",
      terms,
      "",
      `${de ? "Mitgliedschaft verwalten" : "Manage your membership"}: ${siteUrl("/profile/membership")}`,
      `${de ? "Vertrag kündigen" : "Cancel your contract"}: ${siteUrl(de ? "/membership/cancel?lang=de" : "/membership/cancel")}`,
      `${de ? "Vertrag widerrufen" : "Withdraw from your contract"}: ${siteUrl(de ? "/membership/withdraw?lang=de" : "/membership/withdraw")}`,
      `${de ? "Kontakt" : "Contact"}: hello@simbacasa.com`,
    ].join("\n"),
  };
}

export async function queueRefundEmail(db: Executor, userId: string, locale: MembershipLocale,
  refund: { id: string; status: string | null; amount: number } | null,
  details: { reference: string; recipient?: string; withdrawal?: boolean }) {
  if (refund?.status !== "succeeded" || process.env.STRIPE_MEMBERSHIP_REFUND_EMAILS === "1") return;
  const de = locale === "de";
  const amount = contribution(refund.amount, locale);
  const subject = de ? "Bestätigung deiner SimbaCasa-Erstattung" : "Your SimbaCasa refund";
  const text = [
    details.withdrawal
      ? (de ? "Dein Widerruf wurde bearbeitet. Die betroffene Mitgliedschaft wurde beendet."
        : "Your withdrawal has been processed and the relevant membership has ended.")
      : (de ? "Deine Erstattung nach Vertragsende wurde bearbeitet." : "Your refund after cancellation has been processed."),
    `${de ? "Erstattungsbetrag" : "Refund amount"}: ${amount}`,
    `${de ? "Referenz" : "Reference"}: ${details.reference}`,
    `${de ? "Erstattungsnummer" : "Refund reference"}: ${refund.id}`,
    de ? "Die Erstattung geht an das ursprünglich verwendete Zahlungsmittel. Die Gutschrift kann einige Tage dauern."
      : "The refund goes to the original payment method. It may take a few days to appear.",
  ].join("\n");
  await db.insert(membershipBillingMail).values({
    key: `refund:${refund.id}`, userId, kind: "refund", periodAt: new Date(),
    payload: { subject, text, recipient: details.recipient || undefined, design: { scenario: "refund-confirmed", locale } },
  }).onConflictDoNothing();
}

export async function readContractConfirmation(userId: string, reference?: string) {
  const [record] = await getDb().select({ payload: membershipBillingMail.payload }).from(membershipBillingMail)
    .where(and(eq(membershipBillingMail.userId, userId), eq(membershipBillingMail.kind, "contract"),
      reference ? eq(membershipBillingMail.key, `contract:${reference}`) : undefined))
    .orderBy(desc(membershipBillingMail.periodAt)).limit(1);
  return record?.payload ?? null;
}
