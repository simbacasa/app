import { emailCatalogue, type CreditNoteFile, type EmailDesign } from "./transactional-email/render";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { membershipBillingMail } from "@/db/schema";
import type { Executor } from "./post-limits";
import { ROARING_MEMBERSHIP_NAME, billingDate, contribution, type MembershipLocale } from "./membership-contract";
import { siteUrl } from "./bot";

type ContractDetails = {
  locale: MembershipLocale; reference: string; version: string; terms: string;
  amountCents: number; interval: "month" | "year"; startsAt: Date; renewsAt: Date; invoice?: string;
};

export function membershipContractEmail({ locale, reference, version, terms, amountCents, interval, startsAt, renewsAt, invoice }: ContractDetails) {
  const de = locale === "de";
  const amount = contribution(amountCents, locale);
  // Our records keep the version on its own.
  const termsName = `${de ? "SimbaCasa-Mitgliedschaftsbedingungen" : "SimbaCasa Membership Terms"} (${version})`;
  return {
    invoice,
    design: { scenario: "membership-contract", locale, actionUrl: siteUrl(`/profile/membership?lang=${locale}`), contractTerms: terms, summary: [
      { label: interval === "year" ? (de ? "Jahresbeitrag inkl. Steuern" : "Annual contribution incl. tax") : (de ? "Monatsbeitrag inkl. Steuern" : "Monthly contribution incl. tax"), value: amount },
      { label: de ? "Beginn" : "Membership starts", value: billingDate(startsAt, locale) },
      { label: de ? "Erste Verlängerung" : "First renewal", value: billingDate(renewsAt, locale) },
      { label: de ? "Vertragsreferenz" : "Contract reference", value: reference },
      { label: de ? "Bedingungen" : "Terms", value: termsName },
      ...(interval === "year" ? [{ label: de ? "Mitgliedschaft" : "Membership", value: ROARING_MEMBERSHIP_NAME }] : []),
    ] } satisfies EmailDesign,
    subject: emailCatalogue["membership-contract"][locale].subject,
    text: [
      de ? "Bestätigung deiner Mitgliedschaft" : "Confirmation of your membership",
      `${de ? "Vertragsreferenz" : "Contract reference"}: ${reference}`,
      `${de ? "Bedingungen" : "Terms"}: ${termsName}`,
      `${interval === "year" ? `${ROARING_MEMBERSHIP_NAME} · ${de ? "Jahresbeitrag inklusive Steuern" : "Annual contribution including tax"}`
        : (de ? "Monatsbeitrag inklusive Steuern" : "Monthly contribution including tax")}: ${amount}`,
      `${de ? "Beginn" : "Membership starts"}: ${billingDate(startsAt, locale)}`,
      `${de ? "Erste Verlängerung" : "First renewal"}: ${billingDate(renewsAt, locale)}`,
      "",
      terms,
      "",
      `${de ? "Mitgliedschaft verwalten" : "Manage your membership"}: ${siteUrl(`/profile/membership?lang=${locale}`)}`,
      `${de ? "Vertrag kündigen" : "Cancel your contract"}: ${siteUrl(`/membership/cancel?lang=${locale}`)}`,
      `${de ? "Vertrag widerrufen" : "Withdraw from your contract"}: ${siteUrl(`/membership/withdraw?lang=${locale}`)}`,
      `${de ? "Kontakt" : "Contact"}: hello@simbacasa.com`,
    ].join("\n"),
  };
}

export async function queueRefundEmail(db: Executor, userId: string, locale: MembershipLocale,
  refund: { id: string; status: string | null; amount: number; creditNote?: CreditNoteFile } | null,
  details: { reference: string; recipient?: string; withdrawal?: boolean }) {
  if (refund?.status !== "succeeded") return;
  const edition = (locale: MembershipLocale) => {
    const de = locale === "de";
    const amount = contribution(refund.amount, locale);
    return { text: [
      details.withdrawal
        ? (de ? "Dein Widerruf wurde bearbeitet. Die betroffene Mitgliedschaft wurde beendet."
          : "Your withdrawal has been processed and the relevant membership has ended.")
        : (de ? "Deine Erstattung nach Vertragsende wurde bearbeitet." : "Your refund after cancellation has been processed."),
      `${de ? "Erstattungsbetrag" : "Refund amount"}: ${amount}`,
      `${de ? "Referenz" : "Reference"}: ${details.reference}`,
      `${de ? "Erstattungsnummer" : "Refund reference"}: ${refund.id}`,
      de ? "Die Erstattung geht an das ursprünglich verwendete Zahlungsmittel. Die Gutschrift kann einige Tage dauern."
        : "The refund goes to the original payment method. It may take a few days to appear.",
    ].join("\n") };
  };
  const delivery = { en: edition("en"), de: edition("de") };
  const text = delivery[locale].text;
  const subject = emailCatalogue["refund-confirmed"][locale].subject;
  await db.insert(membershipBillingMail).values({
    key: `refund:${refund.id}`, userId, kind: "refund", periodAt: new Date(),
    payload: { subject, text, recipient: details.recipient || undefined, 
      design: { scenario: "refund-confirmed", locale, delivery, creditNote: refund.creditNote } },
  }).onConflictDoNothing();
}

export async function readContractConfirmation(userId: string, reference?: string) {
  const [record] = await getDb().select({ payload: membershipBillingMail.payload }).from(membershipBillingMail)
    .where(and(eq(membershipBillingMail.userId, userId), eq(membershipBillingMail.kind, "contract"),
      reference ? eq(membershipBillingMail.key, `contract:${reference}`) : undefined))
    .orderBy(desc(membershipBillingMail.periodAt)).limit(1);
  return record?.payload ?? null;
}
