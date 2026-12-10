/** Shared V0.4 publishing rights for both home offers and searches. */
import { and, desc, eq, gt, lte } from "drizzle-orm";
import { housingRequests, listings, membershipBilling, publishingMemberships } from "@/db/schema";
import { toDayNumber, todayInBerlin } from "./dates";
import type { Executor, PostKind } from "./post-limits";

/** The Berlin day number charging starts on, or null while everything is free. Throws on a malformed setting. */
export function chargingStartDay(env: Record<string, string | undefined> = process.env): number | null {
  const launch = env.MEMBERSHIP_LAUNCH_START?.trim();
  const configured = (env.MEMBERSHIP_LAUNCH_END || env.CHARGING_STARTS || "").trim();
  if (launch) {
    const end = toDayNumber(launch) + 42;
    if (configured && toDayNumber(configured) !== end) throw new Error("The launch publishing window must be six weeks.");
    return end;
  }
  return configured ? toDayNumber(configured) : null;
}

export function launchPublicationSource(day: number, env: Record<string, string | undefined> = process.env) {
  const start = env.MEMBERSHIP_LAUNCH_START?.trim();
  const end = chargingStartDay(env);
  return (!start || todayWithinLaunch(day, toDayNumber(start), end)) ? "launch" as const : "legacy" as const;
}

function todayWithinLaunch(day: number, start: number, end: number | null) {
  return day >= start && (end === null || day < end);
}

/** Does publishing or editing at `now` need a membership? */
export function chargingHasStarted(now: Date, startDay: number | null = chargingStartDay()): boolean {
  return startDay !== null && todayInBerlin(now) >= startDay;
}

export class PublishingMembershipRequiredError extends Error {
  constructor() {
    super("New posts and substantial changes need a paid membership.");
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

export async function activePublishingPeriod(db: Executor, userId: string, now: Date) {
  const [row] = await db.select().from(publishingMemberships)
    .where(and(eq(publishingMemberships.userId, userId),
      lte(publishingMemberships.startsAt, now), gt(publishingMemberships.endsAt, now)))
    .orderBy(desc(publishingMemberships.endsAt)).limit(1);
  return row;
}

export async function activePublishingGrace(db: Executor, userId: string, now: Date) {
  const [row] = await db.select({ subscriptionId: membershipBilling.subscriptionId }).from(membershipBilling)
    .where(and(eq(membershipBilling.userId, userId), gt(membershipBilling.graceUntil, now))).limit(1);
  return row;
}

export async function hasActiveMembership(db: Executor, userId: string, now: Date): Promise<boolean> {
  return Boolean(await activePublishingPeriod(db, userId, now) ?? await activePublishingGrace(db, userId, now));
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
 * The confirmation clock and reminder are handled by listing-reconfirmation.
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
