import { offerHasAvailability, verifiedPostOwner } from "./post-discovery";
import { pauseForConfirmation } from "./publishing-rights";
import { and, eq, gt, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { availabilityBlocks, botNotices, housingRequests, listings, membershipBillingEvents, users } from "@/db/schema";
import { todayInBerlin } from "./dates";
import { countActive, LIMITS, listingCityConflicts, OfferCityLimitError, PostLimitError, withPostOwnerLock, type Executor, type PostKind } from "./post-limits";
import { syncListingPost, syncSearchPost } from "./bot";

// Hosts confirm by hand in My Posts. The reminders and pauses below are legacy recovery helpers that the V1.0 scheduler does not run.
export const CONFIRMATION_DAYS = 28;
export const CONFIRMATION_GRACE_DAYS = 3;
export const CONFIRMATION_REMINDER_DAY = CONFIRMATION_DAYS + CONFIRMATION_GRACE_DAYS - 1;

const DAY = 86_400_000;
const futureOffer = (today: number) => sql`exists (
  select 1 from ${availabilityBlocks}
  where ${availabilityBlocks.listingId} = ${listings.id} and ${availabilityBlocks.endDay} > ${today}
)`;

export function confirmationStage(confirmed: Date, now: Date) {
  const age = todayInBerlin(now) - todayInBerlin(confirmed);
  if (age >= CONFIRMATION_DAYS + CONFIRMATION_GRACE_DAYS) return "pause";
  if (age >= CONFIRMATION_REMINDER_DAY) return "remind";
  return age >= CONFIRMATION_DAYS ? "request" : "current";
}

async function liveForConfirmation(db: Executor, kind: PostKind, id: number, userId: string, today: number) {
  if (kind === "offer") {
    const [post] = await db.select({ confirmedAt: listings.availabilityConfirmedAt }).from(listings)
      .where(and(eq(listings.id, id), eq(listings.hostId, userId), eq(listings.status, "published"), offerHasAvailability(today)));
    return post;
  }
  const [post] = await db.select({ confirmedAt: housingRequests.availabilityConfirmedAt }).from(housingRequests)
    .where(and(eq(housingRequests.id, id), eq(housingRequests.seekerId, userId), eq(housingRequests.status, "open"),
      gt(housingRequests.checkOut, today)));
  return post;
}

export async function reconfirmAvailability(kind: PostKind, id: number, userId: string, now = new Date()) {
  return withPostOwnerLock(userId, async (tx) => {
    const [owner] = await tx.select({ id: users.id }).from(users)
      .where(and(eq(users.id, userId), verifiedPostOwner()));
    if (!owner) return false;
    const today = todayInBerlin(now);
    const post = await liveForConfirmation(tx, kind, id, userId, today);
    if (post) {
      const table = kind === "offer" ? listings : housingRequests;
      await tx.update(table).set({ availabilityConfirmedAt: now }).where(eq(table.id, id));
      return true;
    }

    // Only the system's confirmation pause can be lifted by reconfirming.
    const [paused] = kind === "offer"
      ? await tx.select({ id: listings.id }).from(listings).where(and(eq(listings.id, id), eq(listings.hostId, userId),
        eq(listings.status, "paused"), eq(listings.pausedReason, "confirmation"), futureOffer(today)))
      : await tx.select({ id: housingRequests.id }).from(housingRequests).where(and(eq(housingRequests.id, id),
        eq(housingRequests.seekerId, userId), eq(housingRequests.status, "paused"),
        eq(housingRequests.pausedReason, "confirmation"), gt(housingRequests.checkOut, today)));
    if (!paused) return false;
    if (await countActive(tx, kind, userId, id) >= LIMITS[kind]) throw new PostLimitError(kind);
    if (kind === "offer" && await listingCityConflicts(tx, userId, id)) throw new OfferCityLimitError();
    const restore = { availabilityConfirmedAt: now, pausedReason: null, updatedAt: now.getTime() };
    if (kind === "offer") await tx.update(listings).set({ ...restore, status: "published" }).where(eq(listings.id, id));
    else await tx.update(housingRequests).set({ ...restore, status: "open" }).where(eq(housingRequests.id, id));

    await tx.insert(membershipBillingEvents).values({
      key: `restore:${kind}:${id}:${now.toISOString()}`, userId, kind: "post-reconfirmed",
      details: { postKind: kind, postId: id },
    });
    return true;
  });
}

export const confirmationNoticeKey = (kind: PostKind, id: number, confirmedAt: Date) =>
  `reconfirm:${kind}:${id}:${confirmedAt.toISOString()}`;

export async function dueConfirmationNotices(now: Date, limit: number) {
  const db = getDb();
  const today = todayInBerlin(now);
  // Include the hour-offset edge, then apply the Berlin calendar day rules.
  const cutoff = new Date(now.getTime() - (CONFIRMATION_DAYS - 1) * DAY);
  const [offers, searches] = await Promise.all([
    db.select({ id: listings.id, userId: listings.hostId, confirmedAt: listings.availabilityConfirmedAt, telegramId: users.telegramId, title: listings.title })
      .from(listings).innerJoin(users, eq(users.id, listings.hostId))
      .where(and(eq(listings.status, "published"), lte(listings.availabilityConfirmedAt, cutoff), futureOffer(today), verifiedPostOwner()))
      .orderBy(listings.availabilityConfirmedAt).limit(limit),
    db.select({ id: housingRequests.id, userId: housingRequests.seekerId, confirmedAt: housingRequests.availabilityConfirmedAt, telegramId: users.telegramId, city: housingRequests.city, startDay: housingRequests.checkIn, endDay: housingRequests.checkOut })
      .from(housingRequests).innerJoin(users, eq(users.id, housingRequests.seekerId))
      .where(and(eq(housingRequests.status, "open"), lte(housingRequests.availabilityConfirmedAt, cutoff), gt(housingRequests.checkOut, today), verifiedPostOwner()))
      .orderBy(housingRequests.availabilityConfirmedAt).limit(limit),
  ]);
  const due = [
    ...offers.map((row) => ({ ...row, kind: "offer" as const })),
    ...searches.map((row) => ({ ...row, kind: "search" as const })),
  ].filter((row) => row.confirmedAt && confirmationStage(row.confirmedAt, now) !== "current");
  return due;
}

export async function firstConfirmationSentAt(db: Executor, row: { kind: PostKind; id: number; userId: string }, confirmedAt: Date) {
  const [notice] = await db.select({ sentAt: botNotices.createdAt }).from(botNotices)
    .where(and(eq(botNotices.userId, row.userId), eq(botNotices.outcome, "sent"),
      eq(botNotices.noticeKey, confirmationNoticeKey(row.kind, row.id, confirmedAt))));
  return notice?.sentAt;
}

export async function remainingConfirmationDates(row: Awaited<ReturnType<typeof dueConfirmationNotices>>[number], today: number) {
  const blocks = row.kind === "offer"
    ? await getDb().select({ startDay: availabilityBlocks.startDay, endDay: availabilityBlocks.endDay })
      .from(availabilityBlocks).where(and(eq(availabilityBlocks.listingId, row.id), gt(availabilityBlocks.endDay, today)))
      .orderBy(availabilityBlocks.startDay)
    : [row];
  return blocks.map((block) => ({ startDay: Math.max(block.startDay, today), endDay: block.endDay }));
}

export async function pauseUnconfirmedPosts(now = new Date()) {
  const rows = await dueConfirmationNotices(now, 50);
  let paused = 0;
  for (const row of rows) {
    if (!row.confirmedAt || confirmationStage(row.confirmedAt, now) !== "pause") continue;
    const result = await withPostOwnerLock(row.userId, async (tx) => {
      const current = await liveForConfirmation(tx, row.kind, row.id, row.userId, todayInBerlin(now));
      if (!current?.confirmedAt || confirmationStage(current.confirmedAt, now) !== "pause") return false;
      const sentAt = await firstConfirmationSentAt(tx, row, current.confirmedAt);
      if (!sentAt || todayInBerlin(now) - todayInBerlin(sentAt) < CONFIRMATION_GRACE_DAYS) return false;
      await pauseForConfirmation(tx, row.kind, row.id, now);
      return true;
    });
    if (result) {
      paused++;
      if (row.kind === "offer") await syncListingPost(row.id);
      else await syncSearchPost(row.id);
    }
  }
  return paused;
}
