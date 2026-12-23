export const reportCategories = [
  "scam", "outdated", "no_permission", "commercial_offer", "unfair_price",
  "misleading_search", "commercial_search", "inappropriate_search", "other",
] as const;

export type ReportCategory = (typeof reportCategories)[number];
export type ReportKind = "offer" | "search";

export const reportCategoriesByKind = {
  offer: ["outdated", "scam", "no_permission", "commercial_offer", "unfair_price", "other"],
  search: ["outdated", "scam", "misleading_search", "commercial_search", "inappropriate_search", "other"],
} as const satisfies Record<ReportKind, readonly ReportCategory[]>;

const labels = {
  scam: ["Scam or fake listing", "Betrug oder gefälschter Beitrag"],
  outdated: ["Already taken, or the owner doesn’t reply", "Schon vergeben oder keine Antwort"],
  no_permission: ["Not allowed to be rented out", "Keine Erlaubnis zur Vermietung"],
  commercial_offer: ["Holiday flat or agency", "Ferienunterkunft oder Maklerangebot"],
  unfair_price: ["Unfair price", "Unfairer Mietpreis"],
  misleading_search: ["Misleading search details", "Irreführende Angaben im Gesuch"],
  commercial_search: ["Commercial or agency search", "Gewerbliches oder Maklergesuch"],
  inappropriate_search: ["Inappropriate content", "Unangemessene Inhalte"],
  other: ["Something else", "Etwas anderes"],
} as const satisfies Record<ReportCategory, readonly [string, string]>;

export function reportCategoryLabel(category: ReportCategory, locale: "en" | "de", kind?: ReportKind) {
  if (category === "scam" && kind === "search") return locale === "de" ? "Betrug oder gefälschtes Gesuch" : "Scam or fake search";
  if (category === "outdated" && kind === "search") return locale === "de" ? "Schon etwas gefunden oder keine Antwort" : "Already found a home, or doesn’t reply";
  return labels[category][locale === "de" ? 1 : 0];
}
