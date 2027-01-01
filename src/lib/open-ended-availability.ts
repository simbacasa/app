import { advertisedRecurringRate, recurringCostsUnknown, type AccommodationCosts } from "./accommodation-cost";
import { convertIndicative, type RateSnapshot } from "./exchange-rates";
import { quotedRates, NIGHTS_IN, type BudgetPeriod, type Prices } from "./pricing";
import { formatDay, todayInBerlin } from "./dates";
import { mergeBlocks } from "./blocks";
import type { Block } from "./matching";

export function formatOpenEnded(startDay: number, minimumNights?: number | null, locale: "en" | "de" = "en", date: (day: number, locale: "en" | "de") => string = formatDay) {
  const de = locale === "de";
  const minimum = minimumNights
    ? ` · ${de ? "Mindestens" : "Minimum"} ${minimumNights} ${minimumNights === 1 ? (de ? "Nacht" : "night") : (de ? "Nächte" : "nights")}`
    : "";
  return `${de ? "Ab" : "From"} ${date(startDay, locale)} · ${de ? "Ohne Enddatum" : "Open-ended"}${minimum}`;
}

/** A swap without dates: its start is only the day it was posted, so that day says nothing to others. */
export function datesToAgree(home: { swapOnly?: boolean; openEndedStartDay?: number | null }) {
  return Boolean(home.swapOnly) && home.openEndedStartDay != null;
}

export const datesToAgreeCopy = { en: "Dates to be agreed", de: "Termine nach Absprache" };

/** Intersect unbounded availability with a real, finite query, never a stored substitute date. */
export function availabilityThrough(blocks: Block[], openFrom: number | null | undefined, until: number) {
  return openFrom == null || openFrom >= until ? blocks : mergeBlocks([...blocks, { startDay: openFrom, endDay: until }]);
}

/** `share` is the budget as a share of the price when it falls short, else 1. */
export function openEndedBudget(
  offer: Prices & AccommodationCosts,
  request: { maxBudgetCents: number | null; budgetPeriod: BudgetPeriod | null; currency: string },
  currency: string,
  rates: RateSnapshot | null,
): { fit: "fits" | "over" | "unknown"; share: number } {
  if (offer.swapOnly) return { fit: "fits", share: 1 };
  const unknown = { fit: "unknown", share: 1 } as const;
  if (request.maxBudgetCents === null || !request.budgetPeriod || request.budgetPeriod === "total") return unknown;
  const converted = convertIndicative(request.maxBudgetCents, request.currency, currency, rates, todayInBerlin());
  if (converted === undefined) return unknown;
  const ratesByPeriod = new Map(quotedRates(offer));
  const preferredUnits = [request.budgetPeriod, "month", "week", "night"] as const;
  const unit = preferredUnits.find(period => ratesByPeriod.has(period));
  if (!unit) return unknown;
  const rate = advertisedRecurringRate(ratesByPeriod.get(unit)!, unit, offer);
  const price = rate.cents / NIGHTS_IN[unit];
  const budget = converted / NIGHTS_IN[request.budgetPeriod];
  if (price > budget) return { fit: "over", share: budget / price };
  return recurringCostsUnknown(offer) ? unknown : { fit: "fits", share: 1 };
}
