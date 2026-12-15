import { fromDayNumber, toDayNumber, todayInBerlin } from "./dates";

export type InsightsQuery = { period?: string; start?: string; end?: string };

function validDay(value: unknown): number | undefined {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
  let day: number;
  try { day = toDayNumber(value); } catch { return; }
  if (Number.isFinite(day) && fromDayNumber(day) === value) return day;
}

export function insightsPeriod(query: InsightsQuery, today = todayInBerlin()) {
  const end = validDay(query.end);
  const start = validDay(query.start);
  const custom = query.period === "custom" && start !== undefined && end !== undefined
    && start <= end && end <= today && end - start < 366;
  const period = custom ? "custom" : query.period === "7" || query.period === "90" ? query.period : "30";
  const last = custom ? end! : today;
  const first = custom ? start! : last - Number(period) + 1;
  return { period, start: fromDayNumber(first), end: fromDayNumber(last),
    next: fromDayNumber(last + 1), previous: fromDayNumber(first - (last - first + 1)),
    previousEnd: fromDayNumber(first - 1), invalid: query.period === "custom" && !custom };
}
