import { mergeBlocks } from "./blocks";
import type { Block } from "./matching";
import { fromDayNumber } from "./dates";
import { type FixedStayPrice, type PricePeriod } from "./pricing";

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

/** Intersect the window with real, continuous availability before choosing any dates. */
export function* flexibleStays(window: Block, duration: FlexibleDuration, blocks: Block[], terms: {
  minNights?: number | null; maxNights?: number | null; fixedStayPrice?: FixedStayPrice | null;
} = {}): Generator<Block> {
  const fixed = terms.fixedStayPrice;
  for (const available of mergeBlocks(blocks)) {
    const first = Math.max(window.startDay, available.startDay, fixed?.startDay ?? -Infinity);
    const last = Math.min(window.endDay, available.endDay);
    for (let startDay = first; startDay < last; startDay++) {
      if (fixed && startDay !== fixed.startDay) break;
      const minimum = Math.max(endAfter(startDay, duration.minimum ?? duration.desired, duration.unit),
        startDay + (terms.minNights ?? 1));
      const maximum = Math.min(last, endAfter(startDay, duration.maximum ?? duration.desired, duration.unit),
        startDay + (terms.maxNights ?? Infinity));
      if (minimum > maximum) continue;
      if (fixed) {
        if (fixed.endDay >= minimum && fixed.endDay <= maximum) yield { startDay, endDay: fixed.endDay };
        break;
      }
      const preferred = Math.max(minimum, Math.min(maximum, endAfter(startDay, duration.desired, duration.unit)));
      yield { startDay, endDay: preferred };
      for (let endDay = minimum; endDay <= maximum; endDay++) {
        if (endDay !== preferred) yield { startDay, endDay };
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
  const date = new Date(`${fromDayNumber(start)}T00:00:00Z`);
  const targetMonth = date.getUTCMonth() + length.amount;
  const day = Math.min(date.getUTCDate(), new Date(Date.UTC(date.getUTCFullYear(), targetMonth + 1, 0)).getUTCDate());
  return Date.UTC(date.getUTCFullYear(), targetMonth, day) / 86_400_000;
}
