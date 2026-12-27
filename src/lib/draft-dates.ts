import { fromDayNumber, toDayNumber } from "./dates";

const MONTHS = "jan|feb|mar|mär|apr|may|mai|jun|jul|aug|sep|oct|okt|nov|dec|dez";
const SHORT_YEARS = [
  /\b\d{1,2}[./-]\d{1,2}[./-](\d{2})\b/g,
  new RegExp(`\\b(?:${MONTHS})\\p{L}*\\.?\\s*['’](\\d{2})\\b`, "giu"),
  new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th|\\.)?\\s+(?:${MONTHS})\\p{L}*\\.?\\s+(\\d{2})\\b`, "giu"),
];

/** The years a post writes out, including short ones such as 1.2.27. */
export function statedYears(post: string): Set<string> {
  return new Set([
    ...(post.match(/\b20\d{2}\b/g) ?? []),
    ...SHORT_YEARS.flatMap(pattern => [...post.matchAll(pattern)].map(match => `20${match[1]}`)),
  ]);
}

/** A day number, or a month and day whose year the post leaves out. Day 0 is the month's last day. */
type DraftDay = number | { month: number; day: number } | null;

function readDay(value: string | null, years: Set<string>, edge: "start" | "end"): DraftDay {
  if (!value) return null;
  const monthOnly = /^--(0[1-9]|1[0-2])$/.exec(value);
  if (monthOnly) return { month: Number(monthOnly[1]), day: edge === "start" ? 1 : 0 };
  const yearless = /^--(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.exec(value);
  if (yearless) return { month: Number(yearless[1]), day: Number(yearless[2]) };
  try {
    const day = toDayNumber(value);
    // The assistant may not decide the year, so one the post never mentions is worked out here.
    return years.has(value.slice(0, 4)) ? day : { month: Number(value.slice(5, 7)), day: Number(value.slice(8)) };
  } catch {
    return null;
  }
}

function inYear({ month, day }: { month: number; day: number }, year: number): number {
  const last = Date.UTC(year, month, 0) / 86_400_000;
  return day === 0 ? last : Math.min(last, Date.UTC(year, month - 1, day) / 86_400_000);
}

const yearOf = (day: number) => Number(fromDayNumber(day).slice(0, 4));

/** The first time this month and day comes round on or after `from`. */
function nextOn(value: { month: number; day: number }, from: number): number {
  const day = inYear(value, yearOf(from));
  return day >= from ? day : inYear(value, yearOf(from) + 1);
}

function lastBefore(value: { month: number; day: number }, before: number): number {
  const day = inYear(value, yearOf(before));
  return day < before ? day : inYear(value, yearOf(before) - 1);
}

/** Read one period. `guessed` means no year was given and the next possible one is used. */
export function resolveDraftPeriod(period: { start: string; end: string }, post: string, today: number) {
  const years = statedYears(post);
  const start = readDay(period.start, years, "start");
  const end = readDay(period.end, years, "end");
  if (start === null || end === null) return null;
  const guessed = typeof start !== "number" && typeof end !== "number";
  const endDay = typeof end === "number" ? end : nextOn(end, (typeof start === "number" ? start : today) + 1);
  const startDay = typeof start === "number" ? start : lastBefore(start, endDay);
  if (endDay <= startDay || endDay <= today) return null;
  return { start: fromDayNumber(startDay), end: fromDayNumber(endDay), guessed };
}

/** Read the first day of an open-ended stay. */
export function resolveDraftStart(value: string | null, post: string, today: number) {
  const start = readDay(value, statedYears(post), "start");
  if (start === null) return { start: null, guessed: false };
  return typeof start === "number" ? { start: fromDayNumber(start), guessed: false }
    : { start: fromDayNumber(nextOn(start, today)), guessed: true };
}
