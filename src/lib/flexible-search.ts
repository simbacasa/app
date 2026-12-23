import { mergeBlocks } from "./blocks";
import type { Block } from "./matching";
import { addMonths, type FixedStayPrice, type PricePeriod } from "./pricing";

export type FlexibleDuration = {
  unit: PricePeriod;
  desired: number;
  minimum: number | null;
  maximum: number | null;
};

function endAfter(start: number, amount: number, unit: PricePeriod) {
  if (unit === "month" && amount > 120_000) return Infinity;
  return stayLengthEnd(start, { amount, unit });
}

export function validFlexibleDuration(duration: FlexibleDuration, window: Block) {
  const values = [duration.desired, duration.minimum ?? duration.desired, duration.maximum ?? duration.desired];
  return values.every(value => Number.isSafeInteger(value) && value > 0) &&
    values[1] <= values[0] && values[0] <= values[2] &&
    window.startDay < window.endDay &&
    values[0] <= window.endDay - window.startDay &&
    endAfter(window.startDay, duration.desired, duration.unit) <= window.endDay;
}

type StayTerms = {
  minNights?: number | null; maxNights?: number | null; fixedStayPrice?: FixedStayPrice | null;
  priceWeekCents?: number | null; tentativeDays?: number[];
};

/** Safety limit per home, far above what ordinary searches need. */
const MAX_STAYS = 20_000;

/**
 * Move-in days worth checking. A month's rent depends on how long the months crossed are, which is the
 * same for every move-in day from the 1st to the 28th. The first free day of that stretch allows
 * every stay the later ones do, at the same price. Only the 29th to 31st, a new month, and the day
 * after a "maybe" day can give a different answer.
 */
function moveInDays(first: number, last: number, tentative: Set<number>) {
  const days: number[] = [];
  for (let day = first; day < last; day++) {
    const date = new Date(day * 86_400_000).getUTCDate();
    if (day === first || date === 1 || date > 28 || (tentative.has(day - 1) && !tentative.has(day))) days.push(day);
  }
  return days;
}

/**
 * Move-out days worth checking. Between two of these, the cost and the budget both change evenly
 * with each night, so the cheapest stay for the budget is always at one of the ends.
 */
function moveOutDays(startDay: number, minimum: number, maximum: number, tentative: number[], weekly: boolean) {
  const days = new Set([minimum, maximum]);
  const add = (day: number) => { if (day > minimum && day < maximum) days.add(day); };
  const addWeeks = (from: number, until: number) => {
    for (let day = from; day <= until; day += 7) { add(day); add(day + 1); }
  };
  // Prices count whole months from the move-in day, and 28 or more left-over nights as one more month.
  for (let months = Math.max(0, Math.floor((minimum - startDay) / 31) - 1); ; months++) {
    const monthEnd = stayLengthEnd(startDay, { amount: months, unit: "month" });
    if (monthEnd > maximum) break;
    for (const extra of [0, 1, 27, 28]) add(monthEnd + extra);
    if (weekly) addWeeks(monthEnd, Math.min(maximum, monthEnd + 28));
  }
  if (weekly) addWeeks(startDay + 7 * Math.floor((minimum - startDay) / 7), maximum);
  for (const day of tentative) if (day > startDay) add(day); // Leave before the "maybe" days begin.
  return [...days].sort((a, b) => a - b);
}

/**
 * Intersect the window with real, continuous availability before choosing any dates.
 * Yields the stays that can differ in price or certainty, not every combination of days: a year-long
 * window has tens of thousands of those per home, which made Explore hang.
 */
export function* flexibleStays(window: Block, duration: FlexibleDuration, blocks: Block[], terms: StayTerms = {}): Generator<Block> {
  const fixed = terms.fixedStayPrice;
  const tentative = new Set(terms.tentativeDays);
  const tentativeStarts = [...tentative].filter(day => !tentative.has(day - 1));
  const weekly = terms.priceWeekCents != null;
  let yielded = 0;
  for (const available of mergeBlocks(blocks)) {
    const first = Math.max(window.startDay, available.startDay, fixed?.startDay ?? -Infinity);
    const last = Math.min(window.endDay, available.endDay);
    if (fixed && first !== fixed.startDay) continue;
    for (const startDay of fixed ? (first < last ? [first] : []) : moveInDays(first, last, tentative)) {
      const minimum = Math.max(endAfter(startDay, duration.minimum ?? duration.desired, duration.unit),
        startDay + (terms.minNights ?? 1));
      const maximum = Math.min(last, endAfter(startDay, duration.maximum ?? duration.desired, duration.unit),
        startDay + (terms.maxNights ?? Infinity));
      if (minimum > maximum) continue;
      if (fixed) {
        if (fixed.endDay >= minimum && fixed.endDay <= maximum) yield { startDay, endDay: fixed.endDay };
        continue;
      }
      const preferred = Math.max(minimum, Math.min(maximum, endAfter(startDay, duration.desired, duration.unit)));
      yield { startDay, endDay: preferred };
      yielded++;
      for (const endDay of moveOutDays(startDay, minimum, maximum, tentativeStarts, weekly)) {
        if (endDay === preferred) continue;
        yield { startDay, endDay };
        if (++yielded >= MAX_STAYS) return;
      }
    }
  }
}

export function formatFlexibleDuration(duration: FlexibleDuration, locale: "en" | "de" = "en") {
  const minimum = duration.minimum ?? duration.desired;
  const maximum = duration.maximum ?? duration.desired;
  const units = locale === "de"
    ? { night: ["Nacht", "Nächte"], week: ["Woche", "Wochen"], month: ["Monat", "Monate"] }
    : { night: ["night", "nights"], week: ["week", "weeks"], month: ["month", "months"] };
  return `${minimum === maximum ? minimum : `${minimum}–${maximum}`} ${units[duration.unit][maximum === 1 ? 0 : 1]}`;
}

/** A calendar month ends on the same day of the month, or its last day. */
export function stayLengthEnd(start: number, length: Pick<FlexibleDuration, "unit"> & { amount: number }): number {
  if (length.unit !== "month") return start + length.amount * (length.unit === "week" ? 7 : 1);
  return addMonths(start, length.amount);
}
