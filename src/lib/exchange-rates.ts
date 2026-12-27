import { toDayNumber } from "./dates";

export type RateSnapshot = {
  source: "Frankfurter / ECB" | "Frankfurter";
  rates: Readonly<Record<string, { referenceDate: string; rate: number }>>;
};

// ECB observations are published on working days. Reject rates older than a week.
// Some banks publish the next day's rate the evening before.
export const MAX_REFERENCE_AGE_DAYS = 7;

export function convertIndicative(
  amount: number, from: string, to: string, snapshot: RateSnapshot | null, today: number,
): number | undefined {
  if (from === to) return amount;
  const rateFor = (code: string) => {
    if (code === "EUR") return 1;
    const entry = snapshot?.rates[code];
    if (!entry || !Number.isFinite(entry.rate) || entry.rate <= 0) return undefined;
    try {
      const age = today - toDayNumber(entry.referenceDate);
      return age >= -1 && age <= MAX_REFERENCE_AGE_DAYS ? entry.rate : undefined;
    } catch { return undefined; }
  };
  const origin = rateFor(from), target = rateFor(to);
  return origin === undefined || target === undefined ? undefined : amount * target / origin;
}

/** The currency someone searches in, with what one unit of a post's currency is worth in it. */
export type SearchCurrency = { currency: string; factor: number };

/** Null when the post is already in that currency or there is no current rate. */
export function searchCurrencyFor(
  from: string, to: string | null | undefined, snapshot: RateSnapshot | null, today: number,
): SearchCurrency | null {
  if (!to || to === from) return null;
  const factor = convertIndicative(1, from, to, snapshot, today);
  return factor === undefined ? null : { currency: to, factor };
}
