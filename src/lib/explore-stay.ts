import { flexibleStays, stayLengthEnd, type FlexibleDuration } from "./flexible-search";
import { toDayNumber } from "./dates";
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

export { stayLengthEnd } from "./flexible-search";

type StayLengthHome = {
  blocks: Block[]; openEndedStartDay?: number | null; minNights: number | null; maxNights: number | null; fixedStayPrice?: FixedStayPrice | null;
};

export function* staysForLength(home: StayLengthHome, length: StayLength, today: number) {
  if (home.openEndedStartDay != null) {
    const earliest = Math.max(home.openEndedStartDay, today);
    const start = length.moveIn ?? earliest;
    const last = length.moveIn ?? earliest + (length.unit === "month" ? 365 : 0);
    for (let checkIn = start; checkIn >= earliest && checkIn <= last; checkIn++) {
      const checkOut = stayLengthEnd(checkIn, length);
      if (hostAcceptsLength(home, checkOut - checkIn) && acceptsFixedStay(home.fixedStayPrice, { checkIn, checkOut })) {
        yield { checkIn, checkOut };
      }
    }
  }
  for (const { startDay, endDay } of home.blocks) {
    const earliest = Math.max(startDay, today);
    const start = length.moveIn ?? home.fixedStayPrice?.startDay ?? earliest;
    if (start < earliest || start >= endDay) continue;
    // At most a full calendar cycle per block. Fixed dates need one quote.
    const last = length.moveIn !== null || home.fixedStayPrice ? start : Math.min(endDay - 1, start + 365);
    for (let checkIn = start; checkIn <= last; checkIn++) {
      const checkOut = stayLengthEnd(checkIn, length);
      if (checkOut > endDay) break;
      if (hostAcceptsLength(home, checkOut - checkIn) && acceptsFixedStay(home.fixedStayPrice, { checkIn, checkOut })) {
        yield { checkIn, checkOut };
      }
    }
  }
}

export function acceptsStayLength(home: StayLengthHome, length: StayLength, today: number): boolean {
  return !staysForLength(home, length, today).next().done;
}

export function searchRequestsStayLength(periods: Block[], length: StayLength, today: number, flexible?: FlexibleDuration | null,
  open?: { startDay: number; minimumNights?: number | null; flexible: boolean }): boolean {
  if (open) {
    const start = length.moveIn ?? Math.max(open.startDay, today);
    return start >= Math.max(open.startDay, today) && (open.flexible || start === Math.max(open.startDay, today)) &&
      stayLengthEnd(start, length) - start >= (open.minimumNights ?? 1);
  }
  if (flexible && periods[0]) {
    const window = periods[0];
    const first = Math.max(window.startDay, today, length.moveIn ?? today);
    const last = length.moveIn ?? window.endDay - 1;
    for (let startDay = first; startDay <= last; startDay++) {
      const endDay = stayLengthEnd(startDay, length);
      if (endDay > window.endDay) break;
      if (!flexibleStays(window, flexible, [{ startDay, endDay }], {
        fixedStayPrice: { startDay, endDay, cents: 0 },
      }).next().done) return true;
    }
    return false;
  }
  return periods.some(({ startDay, endDay }) => startDay >= today
    && (length.moveIn === null || startDay === length.moveIn)
    && stayLengthEnd(startDay, length) === endDay);
}
