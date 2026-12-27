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

export const NO_MANDATORY_COSTS = "None";
export const MANDATORY_COST_AMOUNT_REQUIRED = "Enter a regular or one-time amount. An estimate is fine.";

export function mandatoryCostDetails(value?: string | null): string {
  const details = value?.trim() ?? "";
  return /^(none|no (?:additional |mandatory |additional mandatory |mandatory additional )?costs|keine(?: (?:verpflichtenden )?zusatzkosten)?)\.?$/iu.test(details)
    ? "" : details;
}

/** Only copy a clearly stated amount into Telegram, never the free-text note. */
export function telegramMandatoryCosts(value: string | null): string | null {
  const disclosure = value?.trim();
  if (!disclosure) return null;
  if (!mandatoryCostDetails(disclosure)) return "No mandatory additional costs";
  const amounts = [...disclosure.matchAll(/(?:[€£$]\s?\d{1,5}(?:[.,]\d{2})?|\b\d{1,5}(?:[.,]\d{2})?\s?(?:EUR|GBP|USD|€|£|\$))(?![\d.,-])(?:\s+(?:once|per (?:night|week|month|stay)|\/\s*(?:night|week|month|stay)))?/gi)];
  return amounts.length === 1 && !/[~≈–—−]/.test(disclosure) && !/\d\s*-\s*[€£$\d]/.test(disclosure)
    ? `Mandatory additional costs: ${amounts[0][0]}. Details on the listing.`
    : "See listing for mandatory additional costs";
}
