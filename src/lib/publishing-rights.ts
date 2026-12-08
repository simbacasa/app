/**
 * Who may publish, and when it starts costing (decided 7 Dec 2026).
 *
 * One rule, for offers and searches alike:
 *  - Until charging starts, publishing and editing are free for every
 *    approved member.
 *  - From the day it starts, anything that puts a post up or changes it
 *    (posting, editing, "Available again", "Still looking", new dates) needs
 *    an active publishing membership.
 *  - Taking a post down never does: marking it taken or found, closing it,
 *    deleting it.
 *  - An offer published while charging is active needs a current membership
 *    to stay visible. Pre-charging offers and existing searches can run out
 *    their original dates.
 *
 * Charging starts on a date set in the environment, never hard-coded:
 *   CHARGING_STARTS  a Europe/Berlin calendar date (YYYY-MM-DD). From 00:00
 *                    Berlin that day, publishing and editing need a
 *                    membership. Unset: everything is free.
 *
 * The check runs on the server, inside the publishing transaction
 * (src/lib/post-limits.ts), from the server clock.
 */
import { and, eq, gt, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { housingRequests, listings, publishingMemberships } from "@/db/schema";
import { toDayNumber, todayInBerlin } from "./dates";
import type { Executor, PostKind } from "./post-limits";

/** The Berlin day number charging starts on, or null while everything is free. Throws on a malformed setting. */
export function chargingStartDay(env: Record<string, string | undefined> = process.env): number | null {
  const start = (env.CHARGING_STARTS ?? "").trim();
  if (!start) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) {
    throw new Error("CHARGING_STARTS must be a date like 2027-01-11 (Berlin calendar day).");
  }
  return toDayNumber(start);
}

/** Does publishing or editing at `now` need a membership? */
export function chargingHasStarted(now: Date, startDay: number | null = chargingStartDay()): boolean {
  return startDay !== null && todayInBerlin(now) >= startDay;
}

export class PublishingMembershipRequiredError extends Error {
  constructor() {
    super("Posting and editing need a membership now.");
  }
}

export function publishingRightsResponse(error: unknown): Response | null {
  if (error instanceof PublishingMembershipRequiredError) {
    return Response.json({ error: error.message, needsPublishingMembership: true }, { status: 402 });
  }
  return null;
}

/** The server clock for publishing decisions. One place, so tests can fix it. */
export function publishingNow(): Date {
  return new Date();
}

export async function hasActiveMembership(db: Executor, userId: string, now: Date): Promise<boolean> {
  const [row] = await db.select({ id: publishingMemberships.id }).from(publishingMemberships)
    .where(and(eq(publishingMemberships.userId, userId),
      lte(publishingMemberships.startsAt, now), gt(publishingMemberships.endsAt, now)))
    .limit(1);
  return Boolean(row);
}

/**
 * Inside the publishing transaction, before the write: refuse if charging has
 * started and this member has no active membership.
 */
export async function checkPublishingRight(
  db: Executor, userId: string, now: Date, startDay: number | null = chargingStartDay(),
): Promise<void> {
  if (chargingHasStarted(now, startDay) && !(await hasActiveMembership(db, userId, now))) {
    throw new PublishingMembershipRequiredError();
  }
}

/** Shared read-time guard. The two aliases are fixed in application queries. */
export function offerMembershipCondition(alias: "l" | "listings", now: string): string {
  return `(NOT ${alias}.requires_publishing_membership OR EXISTS (
    SELECT 1 FROM publishing_memberships pm WHERE pm.user_id = ${alias}.host_id
      AND pm.starts_at <= ${now} AND pm.ends_at > ${now}
  ))`;
}

export function offerMembershipVisible(now = publishingNow()) {
  // Format the timestamp using the driver and keep the SQL reference fixed.
  const at = sql`${now.toISOString()}::timestamptz`;
  return sql.join(offerMembershipCondition("listings", "@now").split("@now").map(sql.raw), at);
}

/** Persist the pause so My posts can explain it and the bot can remove the announcement. */
export async function pauseOffersWithExpiredMembership(now = publishingNow()): Promise<number[]> {
  const rows = await getDb().update(listings)
    .set({ status: "paused", pausedReason: "membership", updatedAt: now.getTime() })
    .where(and(eq(listings.status, "published"), sql`NOT ${offerMembershipVisible(now)}`))
    .returning({ id: listings.id });
  return rows.map(({ id }) => id);
}

/** After a post goes live again, it's no longer paused for anything. */
export async function clearPause(db: Executor, kind: PostKind, id: number): Promise<void> {
  if (kind === "offer") {
    await db.update(listings).set({ pausedReason: null }).where(eq(listings.id, id));
  } else {
    await db.update(housingRequests).set({ pausedReason: null }).where(eq(housingRequests.id, id));
  }
}

/**
 * Pause one live post because its availability wasn't confirmed in time.
 * The confirmation schedule itself is backlog P1-2; this is the transition it
 * will use.
 */
export async function pauseForConfirmation(db: Executor, kind: PostKind, id: number, now: Date): Promise<void> {
  if (kind === "offer") {
    await db.update(listings).set({ status: "paused", pausedReason: "confirmation", updatedAt: now.getTime() })
      .where(and(eq(listings.id, id), eq(listings.status, "published")));
  } else {
    await db.update(housingRequests).set({ status: "paused", pausedReason: "confirmation", updatedAt: now.getTime() })
      .where(and(eq(housingRequests.id, id), eq(housingRequests.status, "open")));
  }
}
