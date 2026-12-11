import { mergeBlocks } from "./blocks";
import { formatRange, toDayNumber } from "./dates";
import type { Block } from "./matching";

type SearchDates = { checkIn: number; checkOut: number; requestedPeriods?: Block[] | null };

export function requestPeriods(search: SearchDates): Block[] {
  return search.requestedPeriods ?? [{ startDay: search.checkIn, endDay: search.checkOut }];
}

export function normaliseRequestPeriods(input: {
  checkIn: string; checkOut: string; requestedPeriods?: { start: string; end: string }[];
}): Block[] {
  const ranges = input.requestedPeriods ?? [{ start: input.checkIn, end: input.checkOut }];
  return mergeBlocks(ranges.map(({ start, end }) => ({ startDay: toDayNumber(start), endDay: toDayNumber(end) })));
}

export function formatRequestedPeriods(search: SearchDates): string {
  return requestPeriods(search).map(({ startDay, endDay }) => formatRange(startDay, endDay)).join(" · ");
}
