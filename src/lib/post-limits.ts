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
import { getDb } from "@/db";
import { availabilityBlocks, housingRequests, listings } from "@/db/schema";
import { MAX_ACTIVE_LISTINGS, TOO_MANY_LISTINGS } from "./listing-rules";
import { MAX_ACTIVE_SEARCHES, TOO_MANY_SEARCHES } from "./request-rules";
import { todayInBerlin } from "./dates";
import { chargingHasStarted, chargingStartDay, checkPublishingRight, clearPause, publishingNow } from "./publishing-rights";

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

export const LIMITS: Record<PostKind, number> = {
  offer: MAX_ACTIVE_LISTINGS,
  search: MAX_ACTIVE_SEARCHES,
};

/** Live offers: published, visible and with future availability. */
export async function countActiveOffers(db: Executor, userId: string, exceptId?: number): Promise<number> {
  const [row] = await db.select({ n: count() }).from(listings).where(and(
    eq(listings.hostId, userId), eq(listings.status, "published"),
    sql`EXISTS (SELECT 1 FROM ${availabilityBlocks}
      WHERE ${availabilityBlocks.listingId} = ${listings.id}
        AND ${availabilityBlocks.endDay} > ${todayInBerlin()})`,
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
    gt(housingRequests.checkOut, today),
    ...(exceptId ? [ne(housingRequests.id, exceptId)] : []),
  ));
  return Number(row?.n ?? 0);
}

export function countActive(db: Executor, kind: PostKind, userId: string, exceptId?: number) {
  return kind === "offer" ? countActiveOffers(db, userId, exceptId) : countActiveSearches(db, userId, exceptId);
}

/** Serialise all availability and publishing writes from the same member. */
export async function withPostOwnerLock<T>(userId: string, write: (tx: Tx) => Promise<T>): Promise<T> {
  return getDb().transaction(async (tx) => {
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
 * needed: src/lib/publishing-rights.ts), in this same transaction.
 */
export async function publishWithinLimit<T>(
  kind: PostKind,
  userId: string,
  opts: { postId?: number; isAlreadyActive?: (tx: Tx) => Promise<boolean> },
  write: (tx: Tx) => Promise<T>,
): Promise<T> {
  return withPostOwnerLock(userId, async (tx) => {
    const already = opts.isAlreadyActive ? await opts.isAlreadyActive(tx) : false;
    if (!already && await countActive(tx, kind, userId, opts.postId) >= LIMITS[kind]) {
      throw new PostLimitError(kind);
    }
    const now = publishingNow();
    const starts = chargingStartDay();
    await checkPublishingRight(tx, userId, now, starts, kind);
    const result = await write(tx);
    const id = opts.postId ?? (typeof result === "number" ? result : null);
    if (id === null) throw new Error("publishWithinLimit: a new post's write must return its id");
    if (result !== false) {
      await clearPause(tx, kind, id);
      if (!already && !chargingHasStarted(now, starts)) {
        const table = kind === "offer" ? listings : housingRequests;
        await tx.update(table).set({ launchEntitled: true }).where(eq(table.id, id));
      }
    }
    return result;
  });
}

export function postLimitResponse(error: unknown): Response | null {
  if (error instanceof PostLimitError) {
    return Response.json({ error: error.message, limit: LIMITS[error.kind] }, { status: 409 });
  }
  return null;
}
