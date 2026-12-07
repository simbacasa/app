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
import { housingRequests, listings } from "@/db/schema";
import { MAX_ACTIVE_LISTINGS, TOO_MANY_LISTINGS } from "./listing-rules";
import { MAX_ACTIVE_SEARCHES, TOO_MANY_SEARCHES } from "./request-rules";
import { todayInBerlin } from "./dates";
import { checkPublishingRight, recordPublication, publishingNow } from "./publishing-rights";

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

/** Live offers: published. */
export async function countActiveOffers(db: Executor, userId: string, exceptId?: number): Promise<number> {
  const [row] = await db.select({ n: count() }).from(listings).where(and(
    eq(listings.hostId, userId), eq(listings.status, "published"),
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

/**
 * Make (or keep) one post live, within the limit and the publishing rules,
 * atomically.
 *
 * `isAlreadyActive` is read inside the lock: editing a post that is already
 * live never trips the limit, even for members who had more than two before
 * the limit existed. `write` runs in the same transaction. For a new post,
 * `write` must return its id.
 *
 * Every live-making write also passes the publishing-rights check (launch
 * campaign / annual membership, src/lib/publishing-rights.ts) and, the first
 * time a post goes live, records its first publication and basis — all in
 * this one transaction, so neither the limit nor the campaign boundary can
 * be raced.
 */
export async function publishWithinLimit<T>(
  kind: PostKind,
  userId: string,
  opts: { postId?: number; isAlreadyActive?: (tx: Tx) => Promise<boolean> },
  write: (tx: Tx) => Promise<T>,
): Promise<T> {
  return getDb().transaction(async (tx) => {
    // Serialise this member's publishing; other members aren't affected.
    await tx.execute(sql`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`);
    const already = opts.isAlreadyActive ? await opts.isAlreadyActive(tx) : false;
    if (!already && await countActive(tx, kind, userId, opts.postId) >= LIMITS[kind]) {
      throw new PostLimitError(kind);
    }
    const now = publishingNow();
    const decided = await checkPublishingRight(tx, kind, opts.postId, userId, now);
    const result = await write(tx);
    const id = opts.postId ?? (typeof result === "number" ? result : null);
    if (id === null) throw new Error("publishWithinLimit: a new post's write must return its id");
    if (decided && result !== false) await recordPublication(tx, kind, id, decided, now);
    return result;
  });
}

export function postLimitResponse(error: unknown): Response | null {
  if (error instanceof PostLimitError) {
    return Response.json({ error: error.message, limit: LIMITS[error.kind] }, { status: 409 });
  }
  return null;
}
