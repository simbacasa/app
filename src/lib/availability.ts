/**
 * Conversion between the calendar UI's individual days and the half-open
 * blocks that matching works in.
 *
 * This is the bridge between what a host clicks and what the search engine
 * reasons about, so it is kept pure and tested directly: an off-by-one here
 * would silently shift every listing's availability by a day.
 */
import { fromDayNumber } from "./dates";

/**
 * Turn selected days into half-open blocks.
 * Consecutive days collapse into one run; end is the day AFTER the last night.
 */
export function daysToBlocks(days: number[]): { start: string; end: string }[] {
  if (days.length === 0) return [];
  const sorted = [...days].sort((a, b) => a - b);
  const blocks: { start: string; end: string }[] = [];

  let runStart = sorted[0];
  let previous = sorted[0];

  for (const day of sorted.slice(1)) {
    if (day !== previous + 1) {
      blocks.push({ start: fromDayNumber(runStart), end: fromDayNumber(previous + 1) });
      runStart = day;
    }
    previous = day;
  }
  blocks.push({ start: fromDayNumber(runStart), end: fromDayNumber(previous + 1) });
  return blocks;
}

/** Inverse of daysToBlocks, for loading an existing listing into the editor. */
export function blocksToDays(blocks: { startDay: number; endDay: number }[]): number[] {
  const days: number[] = [];
  for (const b of blocks) for (let d = b.startDay; d < b.endDay; d++) days.push(d);
  return days.sort((a, b) => a - b);
}

export const stayUnits = ["days", "weeks", "months", "years"] as const;
export type StayUnit = (typeof stayUnits)[number];
export type DatedPeriod = { start: string; end: string };

/** Calendar months and years clamp to the last day of the destination month. */
export function stayEnd(start: string, count: number, unit: StayUnit): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !Number.isSafeInteger(count) || count < 1) return "";
  const date = new Date(`${start}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== start) return "";
  if (unit === "days" || unit === "weeks") {
    date.setUTCDate(date.getUTCDate() + count * (unit === "weeks" ? 7 : 1));
  } else {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + count * (unit === "years" ? 12 : 1));
    if (!Number.isFinite(date.getTime())) return "";
    const monthEnd = new Date(date);
    monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1, 0);
    date.setUTCDate(Math.min(day, monthEnd.getUTCDate()));
  }
  return !Number.isFinite(date.getTime()) || date.getUTCFullYear() > 9999 ? "" : date.toISOString().slice(0, 10);
}

export function periodsOverlap(periods: DatedPeriod[]): boolean {
  const sorted = [...periods].sort((a, b) => a.start.localeCompare(b.start));
  return sorted.some((period, index) => index > 0 && period.start < sorted[index - 1].end);
}
