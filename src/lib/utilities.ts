export const utilityStatuses = ["included", "partly_included", "not_included"] as const;
export type UtilityStatus = (typeof utilityStatuses)[number];

export const utilityLabels: Record<UtilityStatus, string> = {
  included: "Included",
  partly_included: "Partly included",
  not_included: "Not included",
};

export function readUtilityStatus(status?: UtilityStatus | null, legacy?: boolean | null): UtilityStatus | null {
  return status ?? (legacy == null ? null : legacy ? "included" : "not_included");
}

/** Only copy a clearly stated amount into Telegram, never the free-text note. */
export function telegramMandatoryCosts(value: string | null): string | null {
  const disclosure = value?.trim();
  if (!disclosure) return null;
  if (disclosure.toLowerCase() === "none") return "No mandatory additional costs";
  const amounts = [...disclosure.matchAll(/(?:[€£$]\s?\d{1,5}(?:[.,]\d{2})?|\b\d{1,5}(?:[.,]\d{2})?\s?(?:EUR|GBP|USD|€|£|\$))(?![\d.,-])(?:\s+(?:once|per (?:night|week|month|stay)|\/\s*(?:night|week|month|stay)))?/gi)];
  return amounts.length === 1 && !/[~≈–—−]/.test(disclosure) && !/\d\s*-\s*[€£$\d]/.test(disclosure)
    ? `Mandatory additional costs: ${amounts[0][0]}. Details on the listing.`
    : "See listing for mandatory additional costs";
}
