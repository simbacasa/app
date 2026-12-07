/**
 * Who may have a post live, and why (Product Spec V1.0 ch. 07, 10, 12, D06 —
 * updated 7 Dec 2026).
 *
 * The rule, for offers and searches alike:
 *  - During the 42-day launch campaign every approved member may publish for
 *    free. Each post FIRST published inside the campaign gets a listing-
 *    specific launch-free status: that same post stays free after the
 *    campaign, after a paid membership lapses, through edits, confirmation
 *    pauses and reactivation, until its owner withdraws it or marks it
 *    fulfilled/found.
 *  - A post first published after the campaign needs an active annual
 *    publishing membership while it is live.
 *  - Free status is not transferable: a new post (including a copy of an old
 *    one) is evaluated at its own first publication, and a withdrawn or
 *    fulfilled post that is put back up needs whatever a new post would need
 *    at that moment.
 *  - Nothing here overrides the rest of the lifecycle: active-post limits,
 *    listing dates, availability confirmation and moderation still apply.
 *    "Free to publish" is not the same as "currently live".
 *
 * There is no personal 30-day entitlement and no first-100 offer.
 *
 * Everything is decided on the server, inside the publishing transaction
 * (src/lib/post-limits.ts), from the server clock — never from creation dates,
 * the browser or the member's current payment status. The first publication
 * and its basis are stored once and the database refuses to change them
 * (drizzle/migrations/0016_launch_free_listings.sql).
 *
 * The campaign is configured, never hard-coded:
 *   LAUNCH_CAMPAIGN_START  first day, a Europe/Berlin calendar date (YYYY-MM-DD).
 *                          Unset: no campaign yet (pre-launch, e.g. the pilot).
 *   LAUNCH_CAMPAIGN_DAYS   length in days, default 42.
 *   LAUNCH_CAMPAIGN_ID     provenance label stored on each free post,
 *                          default "launch-<start>".
 * Day 1 is the whole Berlin day LAUNCH_CAMPAIGN_START; the last free day is
 * day LAUNCH_CAMPAIGN_DAYS; from 00:00 Berlin on the next day, new posts need
 * a membership. Same day-number convention as the rest of the app.
 */
import { and, eq, gt, inArray, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { housingRequests, listings, publishingMemberships } from "@/db/schema";
import { toDayNumber, todayInBerlin } from "./dates";
import type { Executor, PostKind } from "./post-limits";

export const DEFAULT_CAMPAIGN_DAYS = 42;

export type PublishBasis = "launch_free" | "membership" | "pre_launch";

export interface LaunchCampaign {
  id: string;
  /** Berlin day number of campaign day 1. */
  startDay: number;
  /** Berlin day number of the first day AFTER the campaign (exclusive end). */
  endDay: number;
  days: number;
}

/** The configured launch campaign, or null before one is set. Throws on a malformed setting. */
export function launchCampaign(env: Record<string, string | undefined> = process.env): LaunchCampaign | null {
  const start = (env.LAUNCH_CAMPAIGN_START ?? "").trim();
  if (!start) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) {
    throw new Error("LAUNCH_CAMPAIGN_START must be a date like 2027-03-01 (Berlin calendar day).");
  }
  const startDay = toDayNumber(start);
  const rawDays = (env.LAUNCH_CAMPAIGN_DAYS ?? "").trim();
  const days = rawDays ? Number(rawDays) : DEFAULT_CAMPAIGN_DAYS;
  if (!Number.isInteger(days) || days < 1 || days > 366) {
    throw new Error("LAUNCH_CAMPAIGN_DAYS must be a whole number of days between 1 and 366.");
  }
  const id = (env.LAUNCH_CAMPAIGN_ID ?? "").trim() || `launch-${start}`;
  return { id, startDay, endDay: startDay + days, days };
}

/** 1-based campaign day of an instant (0 or less before it starts). */
export function campaignDay(now: Date, campaign: LaunchCampaign): number {
  return todayInBerlin(now) - campaign.startDay + 1;
}

export function campaignHasEnded(now: Date, campaign: LaunchCampaign | null): boolean {
  return campaign !== null && todayInBerlin(now) >= campaign.endDay;
}

/** The basis a post gets if it is first published at `now`. */
export function basisAt(now: Date, campaign: LaunchCampaign | null): { basis: PublishBasis; campaignId: string | null } {
  if (!campaign) return { basis: "pre_launch", campaignId: null };
  const day = todayInBerlin(now);
  if (day < campaign.startDay) return { basis: "pre_launch", campaignId: null };
  if (day < campaign.endDay) return { basis: "launch_free", campaignId: campaign.id };
  return { basis: "membership", campaignId: null };
}

export interface PostRights {
  publishBasis: PublishBasis | null;
  launchFreeEndedAt: Date | null;
}

/**
 * Does putting this post live at `now` need an active membership?
 * `post` is null for a brand-new post.
 */
export function needsMembershipToPublish(
  post: PostRights | null, now: Date, campaign: LaunchCampaign | null,
): boolean {
  if (post?.publishBasis && !post.launchFreeEndedAt) {
    // Its own basis decides, for as long as it hasn't ended.
    return post.publishBasis === "membership";
  }
  // New, never live, or a free status that its owner ended: same as a new post now.
  return basisAt(now, campaign).basis === "membership";
}

/** Is the post free of any membership requirement while it stays live? */
export function isLaunchFree(post: PostRights): boolean {
  return post.publishBasis === "launch_free" && !post.launchFreeEndedAt;
}

export class PublishingMembershipRequiredError extends Error {
  constructor() {
    super("The free launch period has ended: new posts need an annual publishing membership.");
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

const table = (kind: PostKind) => (kind === "offer" ? listings : housingRequests);
const ownerColumn = (kind: PostKind) => (kind === "offer" ? listings.hostId : housingRequests.seekerId);

async function loadRights(db: Executor, kind: PostKind, id: number, userId: string): Promise<PostRights | null> {
  const t = table(kind);
  const [row] = await db.select({ publishBasis: t.publishBasis, launchFreeEndedAt: t.launchFreeEndedAt })
    .from(t).where(and(eq(t.id, id), eq(ownerColumn(kind), userId))).limit(1);
  return row ?? null;
}

/**
 * Inside the publishing transaction, before the write: refuse if this post
 * needs a membership the member doesn't have. Returns what to record after
 * the write, or null when the post isn't this member's (the write then finds
 * nothing and the route answers 404).
 */
export async function checkPublishingRight(
  db: Executor, kind: PostKind, postId: number | undefined, userId: string,
  now: Date, campaign: LaunchCampaign | null = launchCampaign(),
): Promise<{ basis: PublishBasis; campaignId: string | null } | null> {
  const post = postId === undefined ? null : await loadRights(db, kind, postId, userId);
  if (postId !== undefined && !post) return null;
  if (needsMembershipToPublish(post, now, campaign) && !(await hasActiveMembership(db, userId, now))) {
    throw new PublishingMembershipRequiredError();
  }
  return basisAt(now, campaign);
}

/**
 * After the write, same transaction: stamp the first publication (only if it
 * never happened — never overwritten) and clear any pause reason, since the
 * post is live again.
 */
export async function recordPublication(
  db: Executor, kind: PostKind, id: number, decided: { basis: PublishBasis; campaignId: string | null }, now: Date,
): Promise<void> {
  const t = table(kind);
  await db.update(t).set({
    firstPublishedAt: now, publishBasis: decided.basis,
    publishBasisCampaign: decided.campaignId, publishBasisSource: "publish",
  }).where(and(eq(t.id, id), isNull(t.firstPublishedAt)));
  await db.update(t).set({ pausedReason: null }).where(and(eq(t.id, id), isNotNull(t.pausedReason)));
}

/**
 * The owner withdrew the post or marked it fulfilled/found: its launch-free
 * (or pre-launch) status ends for good. Membership-based posts have nothing
 * to end. Never called by date expiry, confirmation pauses or moderation.
 */
export async function endFreeStatus(
  db: Executor, kind: PostKind, id: number, userId: string, reason: "withdrawn" | "fulfilled", now: Date,
): Promise<void> {
  const t = table(kind);
  await db.update(t).set({ launchFreeEndedAt: now, launchFreeEndReason: reason })
    .where(and(eq(t.id, id), eq(ownerColumn(kind), userId), isNull(t.launchFreeEndedAt),
      inArray(t.publishBasis, ["launch_free", "pre_launch"])));
}

/**
 * Daily: pause live posts that depend on a membership their owner no longer
 * has. Launch-free posts are never touched. Returns the paused ids so their
 * Telegram posts can be taken down. Drafts, history and profile stay as they
 * are; the owner reactivates after renewing.
 */
export async function pausePostsWithoutRight(
  now: Date = publishingNow(), campaign: LaunchCampaign | null = launchCampaign(), db: Executor = getDb(),
): Promise<{ offers: number[]; searches: number[] }> {
  const ended = campaignHasEnded(now, campaign);
  // Raw SQL: pass the instant as text (postgres-js won't bind a Date here).
  const at = now.toISOString();
  const lacksMembership = (owner: typeof listings.hostId | typeof housingRequests.seekerId) => sql`NOT EXISTS (
    SELECT 1 FROM publishing_memberships m WHERE m.user_id = ${owner}
      AND m.starts_at <= ${at}::timestamptz AND m.ends_at > ${at}::timestamptz)`;
  const dependsOnMembership = (t: typeof listings | typeof housingRequests) => or(
    eq(t.publishBasis, "membership"),
    // A free status its owner ended, put back up: needs what a new post needs.
    ended ? isNotNull(t.launchFreeEndedAt) : sql`false`,
  );

  const offers = await db.update(listings).set({ status: "paused", pausedReason: "membership", updatedAt: now.getTime() })
    .where(and(eq(listings.status, "published"), dependsOnMembership(listings), lacksMembership(listings.hostId)))
    .returning({ id: listings.id });
  const searches = await db.update(housingRequests)
    .set({ status: "paused", pausedReason: "membership", updatedAt: now.getTime() })
    .where(and(eq(housingRequests.status, "open"), dependsOnMembership(housingRequests),
      lacksMembership(housingRequests.seekerId)))
    .returning({ id: housingRequests.id });
  return { offers: offers.map((r) => r.id), searches: searches.map((r) => r.id) };
}

/**
 * Pause one live post because its availability wasn't confirmed in time.
 * The confirmation schedule itself is backlog P1-2; this is the transition it
 * will use. Free status is untouched.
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
