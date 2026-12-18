import { bilingualDelivery } from "./transactional-email/language";
import { membershipTermsAnnual } from "./membership-terms-monthly";
import type { EmailDesign } from "./transactional-email/render";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { membershipBillingMail } from "@/db/schema";
import type { Executor } from "./post-limits";
import { billingDate, contribution, MEMBERSHIP_TERMS_VERSION, type MembershipLocale } from "./membership-contract";
import { siteUrl } from "./bot";

type ContractDetails = {
  locale: MembershipLocale; reference: string; version: string; terms: string;
  amountCents: number; interval: "month" | "year"; startsAt: Date; renewsAt: Date;
};

function contractTerms(locale: MembershipLocale) {
  return membershipTermsAnnual[locale].map(([heading, paragraph]) => `${heading}\n${paragraph}`).join("\n\n");
}

export function membershipContractEmail(details: ContractDetails) {
  const original = contractVariant(details);
  // Only provide a second rendering of the terms when the accepted snapshot
  // matches this edition. Never substitute newer terms for earlier contracts.
  if (details.version !== MEMBERSHIP_TERMS_VERSION || details.terms !== contractTerms(details.locale)) return original;
  const delivery = bilingualDelivery(locale => {
    const variant = contractVariant({ ...details, locale, terms: contractTerms(locale) });
    return { text: variant.text, summary: variant.design.summary, actionUrl: variant.design.actionUrl };
  });
  return { ...original, design: { ...original.design, delivery } };
}

function contractVariant({ locale, reference, version, terms, amountCents, interval, startsAt, renewsAt }: ContractDetails) {
  const de = locale === "de";
  const amount = contribution(amountCents, locale);
  return {
    design: { scenario: "membership-contract", locale, actionUrl: siteUrl(`/profile/membership?lang=${locale}`), summary: [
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
      `${de ? "Mitgliedschaft verwalten" : "Manage your membership"}: ${siteUrl(`/profile/membership?lang=${locale}`)}`,
      `${de ? "Vertrag kündigen" : "Cancel your contract"}: ${siteUrl(`/membership/cancel?lang=${locale}`)}`,
      `${de ? "Vertrag widerrufen" : "Withdraw from your contract"}: ${siteUrl(`/membership/withdraw?lang=${locale}`)}`,
      `${de ? "Kontakt" : "Contact"}: hello@simbacasa.com`,
    ].join("\n"),
  };
}

export async function queueRefundEmail(db: Executor, userId: string, locale: MembershipLocale,
  refund: { id: string; status: string | null; amount: number } | null,
  details: { reference: string; recipient?: string; withdrawal?: boolean }) {
  if (refund?.status !== "succeeded") return;
  const delivery = bilingualDelivery(locale => {
    const de = locale === "de";
    const amount = contribution(refund.amount, locale);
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
    return { text };
  });
  const subject = locale === "de" ? "Bestätigung deiner SimbaCasa-Erstattung" : "Your SimbaCasa refund";
  const text = delivery[locale].text;
  await db.insert(membershipBillingMail).values({
    key: `refund:${refund.id}`, userId, kind: "refund", periodAt: new Date(),
    payload: { subject, text, recipient: details.recipient || undefined, design: { scenario: "refund-confirmed", locale, delivery } },
  }).onConflictDoNothing();
}

export async function readContractConfirmation(userId: string, reference?: string) {
  const [record] = await getDb().select({ payload: membershipBillingMail.payload }).from(membershipBillingMail)
    .where(and(eq(membershipBillingMail.userId, userId), eq(membershipBillingMail.kind, "contract"),
      reference ? eq(membershipBillingMail.key, `contract:${reference}`) : undefined))
    .orderBy(desc(membershipBillingMail.periodAt)).limit(1);
  return record?.payload ?? null;
}
