import { offerHasAvailability } from "./post-discovery";
import { HiddenPostInCityError, SuspendedPostError } from "./post-moderation-policy";
import { listingGraceExists, paidListingVisibility } from "./listing-visibility-policy";
/**
 * Active-post limits: at most two live offers and two live searches per
 * member (spec ch. 07, D10). Drafts, taken, archived, hidden, found, closed
 * and expired posts don't count, so this is never a lifetime limit.
 *
 * Every path that can make a post live (create, edit-reopen, status change)
 * runs inside publishWithinLimit(): one transaction that first locks the
 * member's own users row (SELECT … FOR UPDATE), then counts, then writes.
 * Two requests from the same member therefore run one after the other, and
 * the second one sees the first one's post — the check can't be raced.
 * Other members are never blocked by the lock.
 */
import { and, count, eq, gt, ne, sql } from "drizzle-orm";
import { getDb, getServiceDb } from "@/db";
import { availabilityBlocks, housingRequests, listingPublicationEntitlements, listings, publicationAttempts, users } from "@/db/schema";
import { MAX_ACTIVE_LISTINGS, MAX_NEW_POSTS_A_DAY, TOO_MANY_LISTINGS, TOO_MANY_NEW_POSTS } from "./listing-rules";
import { MAX_ACTIVE_SEARCHES, TOO_MANY_SEARCHES } from "./request-rules";
import { todayInBerlin } from "./dates";
import { clearPause, publishingNow } from "./publishing-rights";

import { IdCheckRequiredError, needsIdCheckToPublish } from "./session";
import { publicationEntitlement, recordPublication } from "./publication-entitlement";
import { Refusal } from "./refusal";

export type Db = ReturnType<typeof getDb>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
/** Anything that can run queries: the database or an open transaction. */
export type Executor = Db | Tx;

export type PostKind = "offer" | "search";

export class PostLimitError extends Refusal {
  constructor(public kind: PostKind) {
    super(kind === "offer" ? TOO_MANY_LISTINGS : TOO_MANY_SEARCHES);
  }
}

export class DailyPostLimitError extends Refusal {
  constructor() { super(TOO_MANY_NEW_POSTS); }
}

export class OfferCityLimitError extends Refusal {
  constructor() { super("You already have an active home offer in this city."); }
}

export async function activeOfferInCity(db: Executor, userId: string, city: string, country: string, exceptId?: number) {
  const [offer] = await db.select({ id: listings.id }).from(listings).where(and(
    eq(listings.hostId, userId), eq(listings.status, "published"),
    sql`lower(btrim(${listings.city})) = lower(btrim(${city}))`,
    eq(listings.country, country.toUpperCase()),
    exceptId ? ne(listings.id, exceptId) : undefined,
    offerHasAvailability(todayInBerlin()),
  )).limit(1);
  return Boolean(offer);
}

export async function listingCityConflicts(tx: Tx, userId: string, id: number) {
  const [listing] = await tx.select({ city: listings.city, country: listings.country }).from(listings)
    .where(and(eq(listings.id, id), eq(listings.hostId, userId)));
  return Boolean(listing && await activeOfferInCity(tx, userId, listing.city, listing.country, id));
}

/**
 * HQ hid another post of the same kind by this member in the same city, and it's still hidden. Until
 * that is settled they can't put the same home or search up again (Boris, 27 Dec 2026). A post hidden
 * only because it was out of date, or because the member was suspended, doesn't count.
 */
async function hiddenPostInCity(tx: Tx, kind: PostKind, userId: string, id: number) {
  const table = sql.identifier(kind === "offer" ? "listings" : "housing_requests");
  const owner = sql.identifier(kind === "offer" ? "host_id" : "seeker_id");
  const [found] = await tx.execute(sql`SELECT 1 FROM ${table} post JOIN ${table} hidden
      ON hidden.${owner} = post.${owner} AND hidden.id <> post.id AND hidden.status = 'hidden' AND NOT hidden.hidden_by_member_suspension
      AND lower(btrim(hidden.city)) = lower(btrim(post.city)) AND hidden.country = post.country
    WHERE post.id = ${id} AND post.${owner} = ${userId}
      AND NOT coalesce((SELECT reason FROM hq_audit WHERE target = ${kind + ":"} || hidden.id AND action = 'listing-hide' ORDER BY id DESC LIMIT 1), '')
        LIKE '{"reason":"unavailable"%' LIMIT 1`);
  return Boolean(found);
}

export const LIMITS: Record<PostKind, number> = {
  offer: MAX_ACTIVE_LISTINGS,
  search: MAX_ACTIVE_SEARCHES,
};

/** Live offers: published, visible and with future availability. */
export async function countActiveOffers(db: Executor, userId: string, exceptId?: number): Promise<number> {
  const [row] = await db.select({ n: count() }).from(listings).where(and(
    eq(listings.hostId, userId), eq(listings.status, "published"),
    offerHasAvailability(todayInBerlin()),
    ...(exceptId ? [ne(listings.id, exceptId)] : []),
  ));
  return Number(row?.n ?? 0);
}

/** Live searches: open and not yet past check-out (expired is never stored). */
export async function countActiveSearches(
  db: Executor, userId: string, exceptId?: number, today: number = todayInBerlin(),
): Promise<number> {
  const [row] = await db.select({ n: count() }).from(housingRequests).where(and(
    eq(housingRequests.seekerId, userId), eq(housingRequests.status, "open"),
    sql`(${housingRequests.checkOut} IS NULL OR ${housingRequests.checkOut} > ${today})`,
    ...(exceptId ? [ne(housingRequests.id, exceptId)] : []),
  ));
  return Number(row?.n ?? 0);
}

export function countActive(db: Executor, kind: PostKind, userId: string, exceptId?: number) {
  return kind === "offer" ? countActiveOffers(db, userId, exceptId) : countActiveSearches(db, userId, exceptId);
}

/** Serialise all availability and publishing writes from the same member. */
export async function withPostOwnerLock<T>(userId: string, write: (tx: Tx) => Promise<T>): Promise<T> {
  return getServiceDb().transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`);
    return write(tx);
  });
}

/**
 * Make (or keep) one post live, within the limit and the publishing rules,
 * atomically.
 *
 * `isAlreadyActive` is read inside the lock: editing a post that is already
 * live never trips the limit, even for members who had more than two before
 * the limit existed. `write` runs in the same transaction. For a new post,
 * `write` must return its id.
 *
 * Every live-making write (posting, editing, putting back up) also passes
 * the publishing-rights check (once charging has started, a membership is
 * needed: src/lib/publishing-rights.ts), in this same transaction. A post
 * from the free launch can be edited without one, as long as `keepsLaunchPost`
 * says it is still the same post.
 */
type PublishOptions = { postId?: number; isAlreadyActive?: (tx: Tx) => Promise<boolean>; isFreeCorrection?: (tx: Tx) => Promise<boolean>; keepsLaunchPost?: (tx: Tx) => Promise<boolean>; checkNewPublication?: (tx: Tx) => Promise<void> };

export function publicationAttempt(request: Request) {
  const value = request.headers.get("Idempotency-Key");
  return value && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value) ? value : null;
}

export async function findPublicationAttempt(tx: Executor, kind: PostKind, userId: string, attemptId: string) {
  const [existing] = await tx.select({ id: publicationAttempts.postId }).from(publicationAttempts).where(and(
    eq(publicationAttempts.userId, userId), eq(publicationAttempts.kind, kind), eq(publicationAttempts.attemptId, attemptId),
  ));
  return existing?.id;
}

export async function publishOnce(kind: PostKind, userId: string, attemptId: string | null, write: (tx: Tx) => Promise<number>) {
  return withPostOwnerLock(userId, async (tx) => {
    if (attemptId) {
      const previous = await findPublicationAttempt(tx, kind, userId, attemptId);
      if (previous !== undefined) return { id: previous, created: false };
    }
    const id = await publishLocked(tx, kind, userId, {}, write);
    if (attemptId) await tx.insert(publicationAttempts).values({ userId, kind, attemptId, postId: id });
    return { id, created: true };
  });
}

export async function publishWithinLimit<T>(
  kind: PostKind,
  userId: string,
  opts: PublishOptions,
  write: (tx: Tx, freeCorrection: boolean) => Promise<T>,
): Promise<T> {
  return withPostOwnerLock(userId, (tx) => publishLocked(tx, kind, userId, opts, write));
}

async function publishLocked<T>(
  tx: Tx, kind: PostKind, userId: string, opts: PublishOptions,
  write: (tx: Tx, freeCorrection: boolean) => Promise<T>,
): Promise<T> {
  const [owner] = await tx.select({ idCheckStatus: users.idCheckStatus, communityActivationRequired: users.communityActivationRequired, communityActivatedAt: users.communityActivatedAt }).from(users).where(eq(users.id, userId));
  if (!owner || (owner.communityActivationRequired && !owner.communityActivatedAt) || needsIdCheckToPublish(owner)) throw new IdCheckRequiredError();
  const now = publishingNow();
  const table = kind === "offer" ? listings : housingRequests;
  const [current] = opts.postId ? await tx.select({ status: table.status, pausedReason: table.pausedReason, launchEntitled: table.launchEntitled }).from(table)
    .where(and(eq(table.id, opts.postId), eq(kind === "offer" ? listings.hostId : housingRequests.seekerId, userId))) : [];
  if (current?.status === "hidden") throw new SuspendedPostError();
  const already = opts.isAlreadyActive ? await opts.isAlreadyActive(tx) : false;
  if (!already && await countActive(tx, kind, userId, opts.postId) >= LIMITS[kind]) {
    throw new PostLimitError(kind);
  }
  // Posts that come back after a missed confirmation aren't announced as new. Rows stay when a post is deleted.
  if (!already && current?.pausedReason !== "confirmation") {
    const [row] = await tx.select({ n: count() }).from(listingPublicationEntitlements).where(and(
      eq(listingPublicationEntitlements.userId, userId),
      gt(listingPublicationEntitlements.publishedAt, new Date(now.getTime() - 86_400_000))));
    if (row.n >= MAX_NEW_POSTS_A_DAY) throw new DailyPostLimitError();
  }
  const besideHidden = already && opts.postId ? await hiddenPostInCity(tx, kind, userId, opts.postId) : false;
  const [visible] = already && opts.postId ? await tx.select({
    inGrace: listingGraceExists(sql`${userId}`, now),
    allowed: paidListingVisibility(kind, table.id, kind === "offer" ? listings.hostId : housingRequests.seekerId, table.launchEntitled, now),
  }).from(table).where(eq(table.id, opts.postId)) : [];
  // A free launch post stays free while it's the same post, also when it comes back after a pause.
  const sameLaunchPost = (already ? visible?.allowed : current?.status === "paused")
    && current?.launchEntitled && (!opts.keepsLaunchPost || await opts.keepsLaunchPost(tx));
  const correction = already && visible?.allowed && (sameLaunchPost
    || Boolean(await opts.isFreeCorrection?.(tx)) || visible.inGrace);
  const entitlement = correction ? null : sameLaunchPost
    ? { source: "launch" as const, paymentId: null, subscriptionId: null } : await publicationEntitlement(tx, userId, now);
  if (!already) await opts.checkNewPublication?.(tx);
  const result = await write(tx, Boolean(correction));
  const id = opts.postId ?? (typeof result === "number" ? result : null);
  if (id === null) throw new Error("publishWithinLimit: a new post's write must return its id");
  if (result !== false) {
    if (kind === "offer" && await listingCityConflicts(tx, userId, id)) throw new OfferCityLimitError();
    if (!besideHidden && await hiddenPostInCity(tx, kind, userId, id)) throw new HiddenPostInCityError();
    await clearPause(tx, kind, id);
    if (!already && entitlement) {
      if (current?.pausedReason === "confirmation") {
        await tx.update(table).set({ availabilityConfirmedAt: now }).where(eq(table.id, id));
      } else {
        await recordPublication(tx, { userId, kind, postId: id, publishedAt: now, ...entitlement });
      }
    }
  }
  return result;
}

export function postLimitResponse(error: unknown): Response | null {
  if (error instanceof SuspendedPostError || error instanceof HiddenPostInCityError) return Response.json({ error: error.message }, { status: 403 });
  if (error instanceof OfferCityLimitError) return Response.json({ error: error.message, code: "offer_city_limit" }, { status: 409 });
  if (error instanceof DailyPostLimitError) return Response.json({ error: error.message, limit: MAX_NEW_POSTS_A_DAY }, { status: 429 });
  if (error instanceof PostLimitError) {
    return Response.json({ error: error.message, limit: LIMITS[error.kind] }, { status: 409 });
  }
  return null;
}
