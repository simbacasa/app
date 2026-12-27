import { siteUrl } from "./bot";
import { billingDate, contribution } from "./membership-contract";
import { emailCatalogue, type EmailScenario } from "./transactional-email/render";

/** The line about the attached invoice is added when the email goes out. */
function paymentEmail(scenario: EmailScenario, text: string, path?: string) {
  const actionUrl = path && siteUrl(path);
  return {
    subject: emailCatalogue[scenario].en.subject,
    text,
    design: { scenario, locale: "en" as const, ...(actionUrl ? { actionUrl } : {}) },
  };
}

/** The first payment has no receipt of its own: its invoice goes with the contract email. */
export function renewalReceiptEmail({ amountCents, paidAt, until }: { amountCents: number; paidAt: Date; until: Date }) {
  return paymentEmail("payment-receipt",
    `We received your contribution of ${contribution(amountCents, "en")} on ${billingDate(paidAt, "en")}. Your membership now runs until ${billingDate(until, "en")}.`,
    "/profile/membership");
}

export function joiningReceiptEmail(amountCents: number, paidAt: Date) {
  return paymentEmail("joining-receipt",
    `We received your one-time joining contribution of ${contribution(amountCents, "en")} on ${billingDate(paidAt, "en")}. It helps cover our running costs.`);
}

export function cardExpiringEmail({ last4, expiresAt, renewsAt }: { last4: string; expiresAt: Date; renewsAt: Date }) {
  const month = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(expiresAt);
  return paymentEmail("card-expiring",
    `The card we have saved for your membership, ending in ${last4}, expires at the end of ${month}. Your membership renews on ${billingDate(renewsAt, "en")}.\n\nPlease add your new card before then so your renewal goes through.`,
    "/profile/membership");
}
