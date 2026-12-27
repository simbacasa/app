import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { identityProviderAttempts as attempts } from "@/db/schema";
import { costLimits } from "./cost-limits";
import { addToday, countToday, lastDayAtLimit } from "./daily-count";
import { todayInBerlin, toDayNumber } from "./dates";
import { hostedIdentityProviders, stripeIdentityProvider } from "./hosted-identity-policy";

type Db = Pick<ReturnType<typeof getDb>, "insert" | "select">;
type Attempt = typeof attempts.$inferSelect;

const TOTAL = "identity-checks";
const STRIPE = "identity-checks-stripe";

export function dailyIdentityLimits(day = todayInBerlin()) {
  const { launchWeek, identityChecksPerDay } = costLimits;
  return day >= toDayNumber(launchWeek.from) && day <= toDayNumber(launchWeek.to) ? launchWeek : identityChecksPerDay;
}

/** Going back to an open check is not a new one, so no limit ever stops someone halfway. */
export function identityCheckOpen(attempt: Attempt | undefined, now = new Date()) {
  return attempt?.status === "pending" && attempt.expiresAt > now && !attempt.evidenceCleanupQueuedAt;
}

/** Which providers may start a new check for this person now, and what stands in the way if one may not. */
export async function identityChecksLeft(db: Db, userId: string, now = new Date()) {
  const limits = dailyIdentityLimits(todayInBerlin(now));
  const [own] = await db.select({ count: sql<number>`(count(*) + coalesce(sum(${attempts.hostedRetries}), 0))::int` }).from(attempts)
    .where(and(eq(attempts.userId, userId), inArray(attempts.provider, [...hostedIdentityProviders])));
  const person = own.count < costLimits.identityChecksPerPerson;
  const didit = person && await countToday(db, TOTAL, now) < limits.total;
  const stripe = didit && await countToday(db, STRIPE, now) < limits.stripe;
  return { didit, stripe, reason: person ? "day" as const : "person" as const };
}

export async function countIdentityCheck(db: Db, provider: string, now = new Date()) {
  await addToday(db, TOTAL, null, now);
  if (provider === stripeIdentityProvider) await addToday(db, STRIPE, null, now);
}

export function newIdentityCheckAllowed(left: Awaited<ReturnType<typeof identityChecksLeft>>, provider: string) {
  return provider === stripeIdentityProvider ? left.stripe : left.didit;
}

export type IdentityLimitReached = { provider: "all" | "stripe"; day: number; limit: number; today: boolean };

/** For HQ: the last day in the past week on which automatic checks, or only those at Stripe, ran out. */
export async function identityLimitsReached(now = new Date()): Promise<IdentityLimitReached[]> {
  const db = getDb();
  const total = await lastDayAtLimit(db, TOTAL, day => dailyIdentityLimits(day).total, now);
  const stripe = await lastDayAtLimit(db, STRIPE, day => dailyIdentityLimits(day).stripe, now);
  const today = todayInBerlin(now);
  return [
    ...(total === null ? [] : [{ provider: "all" as const, day: total, limit: dailyIdentityLimits(total).total, today: total === today }]),
    ...(stripe === null || stripe === total ? []
      : [{ provider: "stripe" as const, day: stripe, limit: dailyIdentityLimits(stripe).stripe, today: stripe === today }]),
  ];
}
