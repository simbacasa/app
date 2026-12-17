export type LegalLanguage = "en" | "de";

export const legalLanguageCookie = "simbacasa-legal-language";

const contractualPages = new Set([
  "/terms", "/privacy", "/impressum", "/house-rules", "/withdrawal-information",
  "/verify", "/join/activate", "/membership", "/profile/membership", "/membership/cancel", "/membership/withdraw",
]);

export function isContractualPage(path: string) {
  return contractualPages.has(path.replace(/\/$/, ""));
}

export function legalLanguage(value: string | null | undefined): LegalLanguage {
  return value === "de" ? "de" : "en";
}
