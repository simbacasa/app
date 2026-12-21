import { advertisedRecurringRate, recurringCostsUnknown, type AccommodationCosts } from "./accommodation-cost";
import { convertIndicative, type RateSnapshot } from "./exchange-rates";
import { quotedRates, NIGHTS_IN, type BudgetPeriod, type Prices } from "./pricing";
import { formatDay, todayInBerlin } from "./dates";
import { mergeBlocks } from "./blocks";
import type { Block } from "./matching";

export function formatOpenEnded(startDay: number, minimumNights?: number | null, locale: "en" | "de" = "en") {
  const de = locale === "de";
  const minimum = minimumNights
    ? ` · ${de ? "Mindestens" : "Minimum"} ${minimumNights} ${minimumNights === 1 ? (de ? "Nacht" : "night") : (de ? "Nächte" : "nights")}`
    : "";
  return `${de ? "Ab" : "From"} ${formatDay(startDay, locale)} · ${de ? "Ohne Enddatum" : "Open-ended"}${minimum}`;
}

/** Intersect unbounded availability with a real, finite query, never a stored substitute date. */
export function availabilityThrough(blocks: Block[], openFrom: number | null | undefined, until: number) {
  return openFrom == null || openFrom >= until ? blocks : mergeBlocks([...blocks, { startDay: openFrom, endDay: until }]);
}

export function openEndedBudgetFit(
  offer: Prices & AccommodationCosts,
  request: { maxBudgetCents: number | null; budgetPeriod: BudgetPeriod | null; currency: string },
  currency: string,
  rates: RateSnapshot | null,
): "fits" | "over" | "unknown" {
  if (request.maxBudgetCents === null || !request.budgetPeriod || request.budgetPeriod === "total") return "unknown";
  const converted = convertIndicative(request.maxBudgetCents, request.currency, currency, rates, todayInBerlin());
  if (converted === undefined) return "unknown";
  const ratesByPeriod = new Map(quotedRates(offer));
  const preferredUnits = [request.budgetPeriod, "month", "week", "night"] as const;
  const unit = preferredUnits.find(period => ratesByPeriod.has(period));
  if (!unit) return "unknown";
  const rate = advertisedRecurringRate(ratesByPeriod.get(unit)!, unit, offer);
  if (rate.cents / NIGHTS_IN[unit] > converted / NIGHTS_IN[request.budgetPeriod]) return "over";
  return recurringCostsUnknown(offer) ? "unknown" : "fits";
}
