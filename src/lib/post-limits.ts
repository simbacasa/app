import { offerHasAvailability } from "./post-discovery";
import { SuspendedPostError } from "./post-moderation-policy";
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
import { availabilityBlocks, housingRequests, listings, publicationAttempts, users } from "@/db/schema";
import { MAX_ACTIVE_LISTINGS, TOO_MANY_LISTINGS } from "./listing-rules";
import { MAX_ACTIVE_SEARCHES, TOO_MANY_SEARCHES } from "./request-rules";
import { todayInBerlin } from "./dates";
import { clearPause, publishingNow } from "./publishing-rights";

import { IdCheckRequiredError, needsIdCheckToPublish } from "./session";
import { publicationEntitlement, recordPublication } from "./publication-entitlement";

export type Db = ReturnType<typeof getDb>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
/** Anything that can run queries: the database or an open transaction. */
export type Executor = Db | Tx;

export type PostKind = "offer" | "search";

export class PostLimitError extends Error {
  constructor(public kind: PostKind) {
    super(kind === "offer" ? TOO_MANY_LISTINGS : TOO_MANY_SEARCHES);
  }
}

export class OfferCityLimitError extends Error {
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
  const [visible] = already && opts.postId ? await tx.select({
    inGrace: listingGraceExists(sql`${userId}`, now),
    allowed: paidListingVisibility(kind, table.id, kind === "offer" ? listings.hostId : housingRequests.seekerId, table.launchEntitled, now),
  }).from(table).where(eq(table.id, opts.postId)) : [];
  const correction = already && visible?.allowed && (
    (current?.launchEntitled && (!opts.keepsLaunchPost || await opts.keepsLaunchPost(tx)))
    || Boolean(await opts.isFreeCorrection?.(tx)) || visible.inGrace);
  const entitlement = correction ? null : await publicationEntitlement(tx, userId, now);
  if (!already) await opts.checkNewPublication?.(tx);
  const result = await write(tx, Boolean(correction));
  const id = opts.postId ?? (typeof result === "number" ? result : null);
  if (id === null) throw new Error("publishWithinLimit: a new post's write must return its id");
  if (result !== false) {
    if (kind === "offer" && await listingCityConflicts(tx, userId, id)) throw new OfferCityLimitError();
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
  if (error instanceof SuspendedPostError) return Response.json({ error: error.message }, { status: 403 });
  if (error instanceof OfferCityLimitError) return Response.json({ error: error.message, code: "offer_city_limit" }, { status: 409 });
  if (error instanceof PostLimitError) {
    return Response.json({ error: error.message, limit: LIMITS[error.kind] }, { status: 409 });
  }
  return null;
}
