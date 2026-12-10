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
 *  - A post stays live through its own dates once it's up, whether or not
 *    the membership it went up under has ended. Nothing is paused or taken
 *    down when a membership ends (decided 8 Dec 2026, replacing the earlier
 *    rule that paused offers on expiry).
 *
 * Charging starts on a date set in the environment, never hard-coded:
 *   CHARGING_STARTS  a Europe/Berlin calendar date (YYYY-MM-DD). From 00:00
 *                    Berlin that day, publishing and editing need a
 *                    membership. Unset: everything is free.
 *
 * The check runs on the server, inside the publishing transaction
 * (src/lib/post-limits.ts), from the server clock.
 */
import { and, eq, gt, lte } from "drizzle-orm";
import { housingRequests, listings, membershipBilling, publishingMemberships } from "@/db/schema";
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
  if (row) return true;
  const [grace] = await db.select({ id: membershipBilling.userId }).from(membershipBilling)
    .where(and(eq(membershipBilling.userId, userId), gt(membershipBilling.graceUntil, now)))
    .limit(1);
  return Boolean(grace);
}

/**
 * Inside the publishing transaction, before the write: refuse if charging has
 * started and this member has no active membership.
 */
export function publishingRequiresPayment(kind: PostKind, env: Record<string, string | undefined> = process.env): boolean {
  return (kind === "offer" ? env.PAID_OFFERS_REQUIRED : env.PAID_SEARCHES_REQUIRED) !== "false";
}

export async function checkPublishingRight(
  db: Executor, userId: string, now: Date, startDay: number | null = chargingStartDay(), kind: PostKind = "offer",
): Promise<void> {
  if (publishingRequiresPayment(kind) && chargingHasStarted(now, startDay) && !(await hasActiveMembership(db, userId, now))) {
    throw new PublishingMembershipRequiredError();
  }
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
