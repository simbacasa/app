import { formatOpenEnded } from "./open-ended-availability";
import { formatFlexibleDuration, type FlexibleDuration } from "./flexible-search";
import { mergeBlocks } from "./blocks";
import { formatRange, toDayNumber } from "./dates";
import type { Block } from "./matching";

type SearchDates = { checkIn: number; checkOut: number | null; openEndedMinimumNights?: number | null; requestedPeriods?: Block[] | null; flexibleDuration?: FlexibleDuration | null };

export function requestPeriods(search: SearchDates): Block[] {
  // Older records can contain overlapping ranges. Each requested night counts once.
  if (search.checkOut === null) return [];
  return mergeBlocks(search.requestedPeriods ?? [{ startDay: search.checkIn, endDay: search.checkOut }]);
}

export function normaliseRequestPeriods(input: {
  checkIn: string; checkOut: string | null; requestedPeriods?: { start: string; end: string }[];
}): Block[] {
  if (input.checkOut === null) return [];
  const ranges = input.requestedPeriods ?? [{ start: input.checkIn, end: input.checkOut }];
  return mergeBlocks(ranges.map(({ start, end }) => ({ startDay: toDayNumber(start), endDay: toDayNumber(end) })));
}

export function formatRequestedPeriods(search: SearchDates, locale: "en" | "de" = "en"): string {
  if (search.checkOut === null) return formatOpenEnded(search.checkIn, search.openEndedMinimumNights, locale);
  const dates = requestPeriods(search).map(({ startDay, endDay }) => formatRange(startDay, endDay, locale)).join(" · ");
  if (!search.flexibleDuration) return dates;
  const window = formatRange(search.checkIn, search.checkOut, locale);
  return `${window} · ${locale === "de" ? "Gewünschter Aufenthalt" : "Desired stay"}: ${formatFlexibleDuration(search.flexibleDuration, locale)}`;
}
