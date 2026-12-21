import { toDayNumber } from "./dates";

export type RateSnapshot = {
  source: "Frankfurter / ECB";
  rates: Readonly<Record<string, { referenceDate: string; rate: number }>>;
};

// ECB observations are published on working days. Reject rates older than a week.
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
      return age >= 0 && age <= MAX_REFERENCE_AGE_DAYS ? entry.rate : undefined;
    } catch { return undefined; }
  };
  const origin = rateFor(from), target = rateFor(to);
  return origin === undefined || target === undefined ? undefined : amount * target / origin;
}
