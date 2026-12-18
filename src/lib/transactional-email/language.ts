import type { EmailDesign, EmailLanguage, EmailScenario } from "./render";

export const communityLanguage = "en" as const;

const contractualScenarios = new Set<EmailScenario>([
  "membership-contract", "renewal-reminder-30", "renewal-reminder-7",
  "renewal-confirmation-required", "renewal-recovered", "payment-failed", "payment-failed-reminder", "unpaid-ended",
  "membership-reactivated", "membership-ending", "membership-ended-posts", "posts-grace",
  "cancellation-received", "cancellation-confirmed", "withdrawal-received", "refund-confirmed",
]);

export function isContractualEmail(scenario: EmailScenario) {
  return contractualScenarios.has(scenario);
}

export function bilingualDelivery(variant: (locale: EmailLanguage) => NonNullable<EmailDesign["delivery"]>["en"]) {
  return { en: variant("en"), de: variant("de") };
}
