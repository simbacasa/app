import { fromDayNumber, toDayNumber } from "./dates";
import { acceptsFixedStay, type FixedStayPrice } from "./pricing";
import { hostAcceptsLength, type Block } from "./matching";

export type StayLength = { amount: number; unit: "week" | "month" | "night"; moveIn: number | null };
type Raw = Record<string, string | string[] | undefined>;

export function readStayLength(raw: Raw): StayLength | null {
  if (raw.when !== "length") return null;
  const unit = raw.lengthUnit;
  if (unit !== "week" && unit !== "month" && unit !== "night") return null;
  const amount = typeof raw.length === "string" && /^\d+$/.test(raw.length) ? Number(raw.length) : 0;
  if (amount < 1 || amount > (unit === "month" ? 12 : unit === "week" ? 52 : 366)) return null;
  let moveIn: number | null = null;
  if (raw.moveIn !== undefined) {
    if (typeof raw.moveIn !== "string") return null;
    try { moveIn = toDayNumber(raw.moveIn); } catch { return null; }
  }
  return { amount, unit, moveIn };
}

/** A calendar month ends on the same day of the month, or its last day. */
export function stayLengthEnd(start: number, length: StayLength): number {
  if (length.unit !== "month") return start + length.amount * (length.unit === "week" ? 7 : 1);
  const date = new Date(`${fromDayNumber(start)}T00:00:00Z`);
  const targetMonth = date.getUTCMonth() + length.amount;
  const day = Math.min(date.getUTCDate(), new Date(Date.UTC(date.getUTCFullYear(), targetMonth + 1, 0)).getUTCDate());
  return Date.UTC(date.getUTCFullYear(), targetMonth, day) / 86_400_000;
}

export function acceptsStayLength(home: {
  blocks: Block[]; minNights: number | null; maxNights: number | null; fixedStayPrice?: FixedStayPrice | null;
}, length: StayLength, today: number): boolean {
  return home.blocks.some(({ startDay, endDay }) => {
    const earliest = Math.max(startDay, today);
    const start = length.moveIn ?? home.fixedStayPrice?.startDay ?? earliest;
    if (start < earliest || start >= endDay) return false;
    const matches = (checkIn: number) => {
      const checkOut = stayLengthEnd(checkIn, length);
      return checkOut <= endDay && hostAcceptsLength(home, checkOut - checkIn)
        && acceptsFixedStay(home.fixedStayPrice, { checkIn, checkOut });
    };
    if (length.moveIn !== null || home.fixedStayPrice || length.unit !== "month") return matches(start);

    // Month lengths vary with the start day; scan at most one calendar cycle.
    for (let day = start; day < endDay && day < start + 366; day++) {
      if (matches(day)) return true;
    }
    return false;
  });
}

export function searchRequestsStayLength(periods: Block[], length: StayLength, today: number): boolean {
  return periods.some(({ startDay, endDay }) => startDay >= today
    && (length.moveIn === null || startDay === length.moveIn)
    && stayLengthEnd(startDay, length) === endDay);
}
