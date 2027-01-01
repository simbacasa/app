/**
 * Calendar dates are stored as INTEGER day numbers (days since the Unix epoch),
 * never as ISO strings or timestamps.
 *
 * Why: these are calendar dates ("check in on Mar 3"), not instants. A day
 * number has no time component, so it cannot be shifted across a boundary by a
 * UTC offset — a real hazard here, since Workers run in UTC while users think
 * in Europe/Berlin. It also makes `nights = end - start` plain subtraction and
 * keeps range predicates indexable in SQLite.
 *
 * All date intervals in this codebase are HALF-OPEN: [start, end).
 * A stay of Mar 3 -> Mar 20 is start=Mar 3, end=Mar 20, and lasts 17 nights:
 * you sleep on the 3rd through the 19th and leave on the 20th.
 * Closed intervals would put a ±1 into every comparison, which is exactly
 * where off-by-one bugs breed.
 */

const MS_PER_DAY = 86_400_000;

/** Sentinels for "unbounded", used in place of NULL so SQL min()/max() stay total. */
export const DAY_MIN = -100_000_000;
export const DAY_MAX = 100_000_000;

/** "YYYY-MM-DD" -> day number. Throws on malformed input. */
export function toDayNumber(iso: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) throw new Error(`Invalid date, expected YYYY-MM-DD: ${iso}`);
  const [, y, mo, d] = m;
  const ms = Date.UTC(Number(y), Number(mo) - 1, Number(d));
  if (Number.isNaN(ms)) throw new Error(`Invalid date: ${iso}`);
  const day = ms / MS_PER_DAY;
  // Date.UTC rolls over out-of-range parts (month 13 -> January). Round-trip to reject.
  if (fromDayNumber(day) !== iso) throw new Error(`Invalid date: ${iso}`);
  return day;
}

/** Day number -> "YYYY-MM-DD". */
export function fromDayNumber(day: number): string {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

const formatters = new Map<string, Intl.DateTimeFormat>();

/** Shared formatters, because creating one is slow and Explore formats thousands of dates. */
export function dateFormatter(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}:${JSON.stringify(options)}`;
  let formatter = formatters.get(key);
  if (!formatter) formatters.set(key, formatter = new Intl.DateTimeFormat(locale, options));
  return formatter;
}

// en-CA formats as YYYY-MM-DD, which is what toDayNumber expects.
const berlinDate = dateFormatter("en-CA", {
  timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit",
});

/** Today in Europe/Berlin, as a day number. */
export function todayInBerlin(now: Date = new Date()): number {
  return toDayNumber(berlinDate.format(now));
}

/** Nights in the half-open interval [start, end). */
export function nightsBetween(start: number, end: number): number {
  return end - start;
}

/** Format a stay for display, e.g. "3 Mar – 20 Mar 2026". End is the checkout day. */
export function formatRange(start: number, end: number, locale: "en" | "de" = "en"): string {
  if (locale === "de") return compactDateRange(start, end, locale);
  const fmt = (day: number, withYear: boolean) =>
    dateFormatter("en-GB", {
      timeZone: "UTC",
      day: "numeric",
      month: "short",
      ...(withYear ? { year: "numeric" } : {}),
    }).format(new Date(day * MS_PER_DAY));

  const sameYear =
    new Date(start * MS_PER_DAY).getUTCFullYear() ===
    new Date(end * MS_PER_DAY).getUTCFullYear();

  return `${fmt(start, !sameYear)} to ${fmt(end, true)}`;
}

/** One day for display, e.g. "20 Mar 2026". */
export function formatDay(day: number, locale: "en" | "de" = "en"): string {
  return dateFormatter(locale === "de" ? "de-DE" : "en-GB", {
    timeZone: "UTC", day: "numeric", month: "short", year: "numeric",
  }).format(new Date(day * MS_PER_DAY));
}

/** One day on a card. This year goes without saying. */
export function shortDay(day: number, locale: "en" | "de" = "en", today = todayInBerlin()): string {
  const date = new Date(day * MS_PER_DAY);
  if (date.getUTCFullYear() !== new Date(today * MS_PER_DAY).getUTCFullYear()) return formatDay(day, locale);
  return dateFormatter(locale === "de" ? "de-DE" : "en-GB", { timeZone: "UTC", day: "numeric", month: "short" }).format(date);
}

/** Monday-first grid for a calendar month, using the same UTC day numbers as stays. */
export function calendarMonth(year: number, month: number, locale: "en" | "de" = "en") {
  const first = new Date(Date.UTC(year, month, 1));
  const firstDay = first.getTime() / MS_PER_DAY;
  const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const leading = (first.getUTCDay() + 6) % 7;
  const formatter = dateFormatter(locale === "de" ? "de-DE" : "en-GB", {
    timeZone: "UTC", month: "long", year: "numeric",
  });
  const weekdays = dateFormatter(locale === "de" ? "de-DE" : "en-GB", {
    timeZone: "UTC", weekday: "short",
  });
  return {
    label: formatter.format(first),
    weekdays: Array.from({ length: 7 }, (_, index) => weekdays.format(new Date((4 + index) * MS_PER_DAY))),
    days: Array.from({ length: leading + length }, (_, index) =>
      index < leading ? null : firstDay + index - leading),
  };
}


/** Compact display of two calendar boundaries without changing either date. */
export function compactDateRange(start: number, end: number, locale: "en" | "de" = "en"): string {
  const first = new Date(start * MS_PER_DAY);
  const last = new Date(end * MS_PER_DAY);
  if (start === end) return formatDay(start, locale);

  const sameYear = first.getUTCFullYear() === last.getUTCFullYear();
  if (sameYear && first.getUTCMonth() === last.getUTCMonth()) {
    return `${first.getUTCDate()}${locale === "de" ? "." : ""}–${formatDay(end, locale)}`;
  }

  const short = dateFormatter(locale === "de" ? "de-DE" : "en-GB", {
    timeZone: "UTC", day: "numeric", month: "short",
  });
  return `${sameYear ? short.format(first) : formatDay(start, locale)} – ${formatDay(end, locale)}`;
}

/** An offer range shows move-in and move-out dates. The last night is one day earlier. */
export function rentalDateRange(startDay: number, moveOutDay: number, locale: "en" | "de" = "en") {
  return compactDateRange(startDay, moveOutDay, locale);
}

export const rentalDateHint = { en: "Move-in to move-out", de: "Einzug bis Auszug" } as const;

/** Order two completed date fields while leaving an unfinished pair in place. */
export function orderDateInputs(start: string, end: string): [string, string] {
  const isoDay = /^\d{4}-\d{2}-\d{2}$/;
  return isoDay.test(start) && isoDay.test(end) && end < start ? [end, start] : [start, end];
}

type Period = { startDay: number; endDay: number };

/**
 * Several periods in as few letters as possible, such as "23 Dec – 13 Jan, 1–28 Feb".
 * As many as fit into `letters` are shown, and `rest` counts the others. Dates in this
 * year need no year. Once one is in another year, the last period of each year names it.
 */
export function shortPeriods(periods: readonly Period[], locale: "en" | "de" = "en", letters = 40, today = todayInBerlin()): { shown: string[]; rest: number } {
  const year = (value: number) => new Date(value * MS_PER_DAY).getUTCFullYear();
  const day = dateFormatter(locale === "de" ? "de-DE" : "en-GB", { timeZone: "UTC", day: "numeric", month: "short" });
  const write = (count: number) => {
    const part = periods.slice(0, count);
    const thisYear = part.every(period => year(period.endDay) === year(today));
    return part.map(({ startDay, endDay }, index) => {
      const next = part[index + 1];
      // From about a year on, only both years make the length clear.
      if (endDay - startDay >= 330) return compactDateRange(startDay, endDay, locale);
      const [start, end] = [startDay, endDay].map(value => new Date(value * MS_PER_DAY));
      const dates = start.getUTCMonth() === end.getUTCMonth()
        ? `${start.getUTCDate()}${locale === "de" ? "." : ""}–${day.format(end)}`
        : `${day.format(start)} – ${day.format(end)}`;
      return thisYear || (next && year(next.endDay) === year(endDay)) ? dates : `${dates} ${year(endDay)}`;
    });
  };
  for (let count = periods.length; count > 1; count--) {
    const shown = write(count);
    const rest = periods.length - count;
    if (shown.join(", ").length + (rest ? ` +${rest}`.length : 0) <= letters) return { shown, rest };
  }
  return { shown: write(1), rest: Math.max(0, periods.length - 1) };
}
