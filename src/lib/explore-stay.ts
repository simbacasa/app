import { flexibleStays, stayLengthEnd, type FlexibleDuration } from "./flexible-search";
import { formatDay, toDayNumber } from "./dates";
import { acceptsFixedStay, type FixedStayPrice } from "./pricing";
import { hostAcceptsLength, type Block } from "./matching";

export type StayLength = {
  amount: number; unit: "week" | "month" | "night"; moveIn: number | null;
  /** The period the stay has to fit into, when one was chosen. */
  earliest?: number | null; latest?: number | null;
};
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
  const earliest = readDay(raw.earliest);
  const latest = readDay(raw.latest);
  if (earliest !== null && latest !== null && stayLengthEnd(earliest, { amount, unit }) > latest) return null;
  return { amount, unit, moveIn, earliest, latest };
}

function readDay(value: string | string[] | undefined): number | null {
  if (typeof value !== "string") return null;
  try { return toDayNumber(value); } catch { return null; }
}

/** A start date without an end date. */
export function readOpenStart(raw: Raw): number | null {
  return raw.when === "from" ? readDay(raw.earliest) : null;
}

/** Whether someone could move in on this day. */
export function freeOnDay(home: StayLengthHome, day: number): boolean {
  if (home.fixedStayPrice) return home.blocks.some(block => block.startDay === day) && home.fixedStayPrice.startDay === day;
  return (home.openEndedStartDay != null && home.openEndedStartDay <= day)
    || home.blocks.some(block => block.startDay <= day && block.endDay - day >= (home.minNights ?? 1));
}

export function stayLengthLabel(amount: number, unit: StayLength["unit"], de = false): string {
  const names = de ? { night: ["Nacht", "Nächte"], week: ["Woche", "Wochen"], month: ["Monat", "Monate"] }
    : { night: ["night", "nights"], week: ["week", "weeks"], month: ["month", "months"] };
  return `${amount} ${names[unit][amount === 1 ? 0 : 1]}`;
}

/** What the chosen dates and length mean for the homes shown. */
export function stayNote({ start, end, length }: { start: number | null; end: number | null; length?: string | null }, de = false): string | null {
  const from = start === null ? "" : formatDay(start, de ? "de" : "en");
  const until = end === null ? "" : formatDay(end, de ? "de" : "en");
  if (length) {
    if (from && until) return de ? `Frei für ${length}, irgendwann zwischen ${from} und ${until}.` : `Free for ${length} at some point between ${from} and ${until}.`;
    if (from) return de ? `Frei für ${length}, ab ${from} oder später.` : `Free for ${length} from ${from} or later.`;
    return de ? `Frei für ${length}, egal wann.` : `Free for ${length}, any time.`;
  }
  if (from && until) return de ? `Frei vom ${from} bis ${until}.` : `Free the whole time from ${from} to ${until}.`;
  if (from) return de ? `Einzug am ${from} möglich.` : `Free to move in on ${from}.`;
  return null;
}

export { stayLengthEnd } from "./flexible-search";

type StayLengthHome = {
  blocks: Block[]; openEndedStartDay?: number | null; minNights: number | null; maxNights: number | null; fixedStayPrice?: FixedStayPrice | null;
};

export function* staysForLength(home: StayLengthHome, length: StayLength, today: number) {
  if (home.openEndedStartDay != null) {
    const earliest = Math.max(home.openEndedStartDay, today, length.earliest ?? today);
    const start = length.moveIn ?? earliest;
    const last = length.moveIn ?? earliest + (length.unit === "month" ? 365 : 0);
    for (let checkIn = start; checkIn >= earliest && checkIn <= last; checkIn++) {
      const checkOut = stayLengthEnd(checkIn, length);
      if (length.latest != null && checkOut > length.latest) break;
      if (hostAcceptsLength(home, checkOut - checkIn) && acceptsFixedStay(home.fixedStayPrice, { checkIn, checkOut })) {
        yield { checkIn, checkOut };
      }
    }
  }
  for (const { startDay, endDay } of home.blocks) {
    const earliest = Math.max(startDay, today, length.earliest ?? today);
    const start = length.moveIn ?? home.fixedStayPrice?.startDay ?? earliest;
    if (start < earliest || start >= endDay) continue;
    // At most a full calendar cycle per block. Fixed dates need one quote.
    const last = length.moveIn !== null || home.fixedStayPrice ? start : Math.min(endDay - 1, start + 365);
    for (let checkIn = start; checkIn <= last; checkIn++) {
      const checkOut = stayLengthEnd(checkIn, length);
      if (checkOut > Math.min(endDay, length.latest ?? endDay)) break;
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
