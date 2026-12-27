import { and, eq, gte, lt, sql } from "drizzle-orm";
import type { getDb } from "@/db";
import { supportRateLimits as counts } from "@/db/schema";
import { fromDayNumber, todayInBerlin } from "./dates";

/** Kept a week so HQ can still see that a limit was reached. The daily job removes them. */
const KEEP_MS = 8 * 86_400_000;

type Db = Pick<ReturnType<typeof getDb>, "insert" | "select">;

const dayKey = (name: string, day: number) => `day:${day}:${name}`;

async function countOf(db: Db, key: string) {
  const [row] = await db.select({ count: counts.count }).from(counts).where(eq(counts.key, key));
  return row?.count ?? 0;
}

async function addOne(db: Db, key: string, max: number | null, expiresAt: Date) {
  const [counted] = await db.insert(counts).values({ key, count: 1, expiresAt })
    .onConflictDoUpdate({ target: counts.key, set: { count: sql`${counts.count} + 1` },
      setWhere: max === null ? undefined : lt(counts.count, max) })
    .returning({ key: counts.key });
  return Boolean(counted);
}

export async function countToday(db: Db, name: string, now = new Date()) {
  return countOf(db, dayKey(name, todayInBerlin(now)));
}

/** Counts one more today and says whether it still fitted under `max`. */
export async function addToday(db: Db, name: string, max: number | null = null, now = new Date()) {
  return addOne(db, dayKey(name, todayInBerlin(now)), max, new Date(now.getTime() + KEEP_MS));
}

/** The month in Berlin, such as "2027-01". */
export const monthInBerlin = (now = new Date()) => fromDayNumber(todayInBerlin(now)).slice(0, 7);

const monthKey = (name: string, now: Date) => `month:${monthInBerlin(now)}:${name}`;

export async function countThisMonth(db: Db, name: string, now = new Date()) {
  return countOf(db, monthKey(name, now));
}

/** Counts one more this month and says whether it still fitted under `max`. */
export async function addThisMonth(db: Db, name: string, max: number, now = new Date()) {
  return addOne(db, monthKey(name, now), max, new Date(now.getTime() + 32 * 86_400_000));
}

/** The latest day in the past week on which this count reached its limit. */
export async function lastDayAtLimit(db: Db, name: string, limitOn: (day: number) => number, now = new Date()) {
  const today = todayInBerlin(now);
  const days = Array.from({ length: 7 }, (_, back) => today - back);
  const rows = await db.select({ key: counts.key, count: counts.count }).from(counts)
    .where(and(gte(counts.count, Math.min(...days.map(limitOn))), sql`${counts.key} in ${days.map(day => dayKey(name, day))}`));
  return days.find(day => rows.some(row => row.key === dayKey(name, day) && row.count >= limitOn(day))) ?? null;
}
