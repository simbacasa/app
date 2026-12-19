import type Stripe from "stripe";
import { siteUrl } from "./bot";
import { recordedEmailLanguage } from "./transactional-email/language";
import type { EmailDesign } from "./transactional-email/render";

const invoiceIdPattern = /^in_[A-Za-z0-9_]+$/;

export function renewalNeedsConfirmation(invoice: Stripe.Invoice, eventType: string) {
  const intentStatuses = invoice.payments?.data.filter(link => link.status === "open").flatMap(({ payment }) => {
    const intent = payment.payment_intent;
    return intent && typeof intent !== "string" ? [intent.status] : [];
  }) ?? [];
  return intentStatuses.length ? intentStatuses.includes("requires_action") : eventType === "invoice.payment_action_required";
}

export function renewalRecoveryEdition(scenario: "renewal-confirmation-required" | "renewal-recovered", invoiceId: string, preference?: "en" | "de" | null) {
  const confirmation = scenario === "renewal-confirmation-required";
  const locale = recordedEmailLanguage(preference);
  const params = new URLSearchParams({ lang: locale });
  if (confirmation) params.set("recover", invoiceId);
  const actionUrl = siteUrl(`/profile/membership?${params}`);
  const de = locale === "de";
  const text = confirmation
    ? (de ? "Deine Bank bittet dich, die Zahlung für deine Verlängerung zu bestätigen. Öffne deine Rechnung bei Stripe, um dieselbe Zahlung abzuschließen. Du brauchst keine neue Mitgliedschaft."
      : "Your bank needs you to confirm your renewal payment. Open your Stripe invoice to complete the same payment. You don’t need to buy another membership.")
    : (de ? "Deine Verlängerungszahlung ist eingegangen. Du kannst im bezahlten Zeitraum wieder Beiträge veröffentlichen."
      : "Your renewal payment went through. You can publish again during your paid membership period.");

  return {
    subject: confirmation ? "Confirm your SimbaCasa renewal payment" : "Your SimbaCasa renewal payment went through",
    text: `${text}\n\n${actionUrl}`,
    design: { scenario, locale, actionUrl } satisfies EmailDesign,
  };
}

export function renewalRecoveryEmail(scenario: "renewal-confirmation-required" | "renewal-recovered", invoiceId: string) {
  return renewalRecoveryEdition(scenario, invoiceId, "en");
}

export function renewalHostedInvoice(invoice: Stripe.Invoice, expected: { invoiceId: string; customerId: string; subscriptionId: string }) {
  const id = (value: string | { id: string } | null | undefined) => typeof value === "string" ? value : value?.id;
  if (!invoiceIdPattern.test(expected.invoiceId) || invoice.id !== expected.invoiceId
    || invoice.livemode || invoice.status !== "open" || invoice.amount_remaining <= 0
    || invoice.billing_reason !== "subscription_cycle" || id(invoice.customer) !== expected.customerId
    || id(invoice.parent?.subscription_details?.subscription) !== expected.subscriptionId) return null;
  const href = invoice.hosted_invoice_url;
  if (!href || !URL.canParse(href)) return null;
  const url = new URL(href);
  return url.protocol === "https:" && url.hostname === "invoice.stripe.com" && !url.port
    && !url.username && !url.password ? url.href : null;
}
