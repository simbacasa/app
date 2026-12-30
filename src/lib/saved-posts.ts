import { and, count, desc, eq, inArray, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { housingRequests, listings, savedPosts, users } from "@/db/schema";
import { exploreHomes, type ExploreHome } from "./explore";
import { liveOfferFilter, liveSearchFilter, verifiedPostOwner } from "./post-discovery";
import { memberSearches } from "./requests";
import { savedPostKey, type PostKind, type readSavedPostKey } from "./saved-post-key";

type Row = Pick<typeof savedPosts.$inferSelect, "id" | "listingId" | "requestId">;

const keyOf = (row: Row) => row.listingId !== null ? savedPostKey("offer", row.listingId)
  : row.requestId !== null ? savedPostKey("search", row.requestId) : savedPostKey("removed", row.id);

const savedRows = (userId: string) => getDb()
  .select({ id: savedPosts.id, kind: savedPosts.kind, listingId: savedPosts.listingId, requestId: savedPosts.requestId })
  .from(savedPosts).where(eq(savedPosts.userId, userId)).orderBy(desc(savedPosts.savedAt), desc(savedPosts.id));

/** What the ribbons need: the member's list, and their own posts, which get no ribbon. */
export async function savedKeys(userId: string): Promise<{ saved: string[]; own: string[] }> {
  const db = getDb();
  const [rows, offers, searches] = await Promise.all([
    savedRows(userId),
    db.select({ id: listings.id }).from(listings).where(eq(listings.hostId, userId)),
    db.select({ id: housingRequests.id }).from(housingRequests).where(eq(housingRequests.seekerId, userId)),
  ]);
  return {
    saved: rows.map(keyOf),
    own: [...offers.map(({ id }) => savedPostKey("offer", id)), ...searches.map(({ id }) => savedPostKey("search", id))],
  };
}

export async function savedCount(userId: string): Promise<number> {
  const [row] = await getDb().select({ count: count() }).from(savedPosts).where(eq(savedPosts.userId, userId));
  return row.count;
}

export async function unsavePost(userId: string, { kind, id }: NonNullable<ReturnType<typeof readSavedPostKey>>) {
  const target = kind === "offer" ? savedPosts.listingId : kind === "search" ? savedPosts.requestId : savedPosts.id;
  await getDb().delete(savedPosts).where(and(eq(savedPosts.userId, userId), eq(target, id)));
}

/** False when the member can't open this post right now, or when it's their own. */
export async function savePost(userId: string, kind: PostKind, id: number): Promise<boolean> {
  const db = getDb();
  const [post] = kind === "offer"
    ? await db.select({ id: listings.id }).from(listings).innerJoin(users, eq(users.id, listings.hostId))
      .where(and(eq(listings.id, id), ne(listings.hostId, userId), liveOfferFilter()))
    : await db.select({ id: housingRequests.id }).from(housingRequests).innerJoin(users, eq(users.id, housingRequests.seekerId))
      .where(and(eq(housingRequests.id, id), ne(housingRequests.seekerId, userId), liveSearchFilter()));
  if (!post) return false;
  await db.insert(savedPosts).values({ userId, kind, ...(kind === "offer" ? { listingId: id } : { requestId: id }) }).onConflictDoNothing();
  return true;
}

type SavedPost = { key: string; kind: PostKind } & (
  | { state: "removed" }
  | { state: "live" | "away"; home: ExploreHome }
  | { state: "live" | "away"; search: Awaited<ReturnType<typeof memberSearches>>[number] }
);

/**
 * The member's list, last saved first. A post that is offline for now is "away" and never says why.
 * One that its owner deleted, our team hid or whose owner left is "removed", and nothing about it is returned.
 */
export async function loadSavedPosts(userId: string): Promise<SavedPost[]> {
  const db = getDb();
  const rows = await savedRows(userId);
  const offerIds = rows.flatMap(row => row.listingId ?? []);
  const searchIds = rows.flatMap(row => row.requestId ?? []);
  const [homes, liveHomes, searches, liveSearches] = await Promise.all([
    offerIds.length ? exploreHomes(userId, and(inArray(listings.id, offerIds),
      inArray(listings.status, ["published", "paused", "taken"]), verifiedPostOwner())) : [],
    offerIds.length ? db.select({ id: listings.id }).from(listings).innerJoin(users, eq(users.id, listings.hostId))
      .where(and(inArray(listings.id, offerIds), liveOfferFilter())) : [],
    searchIds.length ? memberSearches(and(inArray(housingRequests.id, searchIds),
      inArray(housingRequests.status, ["open", "paused", "found", "expired"]), verifiedPostOwner())) : [],
    searchIds.length ? db.select({ id: housingRequests.id }).from(housingRequests).innerJoin(users, eq(users.id, housingRequests.seekerId))
      .where(and(inArray(housingRequests.id, searchIds), liveSearchFilter())) : [],
  ]);
  const live = new Set([...liveHomes.map(({ id }) => savedPostKey("offer", id)), ...liveSearches.map(({ id }) => savedPostKey("search", id))]);
  const homeById = new Map(homes.map(home => [home.id, home]));
  const searchById = new Map(searches.map(search => [search.request.id, search]));
  return rows.map((row): SavedPost => {
    const key = keyOf(row);
    const state = live.has(key) ? "live" : "away";
    const home = row.listingId !== null && homeById.get(row.listingId);
    if (home) return { key, kind: "offer", state, home };
    const search = row.requestId !== null && searchById.get(row.requestId);
    if (search) return { key, kind: "search", state, search };
    return { key, kind: row.kind, state: "removed" };
  });
}
