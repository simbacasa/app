/**
 * Stays and reviews.
 *
 * When a host marks a place taken, they say who's staying: one of the
 * approved members, someone outside SimbaCasa, or they'd
 * rather not say. That records a stay, and a stay with a member on both
 * sides lets each of them write one review of the other. Reviews are written
 * text only: with so few stays per person a star rating would say little.
 */
import { randomUUID } from "node:crypto";
import { reviewsEnabled } from "./pilot-flags";
import { and, desc, eq, ilike, isNull, lte, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import { contactReveals, listings, reviews, stays, users } from "@/db/schema";
import { todayInBerlin } from "./dates";
import type { Executor } from "./post-limits";

export const REVIEW_MIN = 20;
export const REVIEW_MAX = 1000;

export interface Person { id: string; name: string | null; image: string | null; telegramHandle: string | null }

const guestFields = { id: users.id, name: users.name, image: users.image };

function eligibleGuest(hostId: string) {
  return and(eq(users.memberStatus, "member"), eq(users.isBanned, false), ne(users.id, hostId));
}

/** Find members by name or a Telegram username the host already knows. */
export async function searchGuests(hostId: string, query: string) {
  const term = query.trim();
  if (term.length < 2 || term.length > 100) return [];
  const handle = term.startsWith("@") ? term : `@${term}`;
  const handleMatch = sql`lower(${users.telegramHandle}) = ${handle.toLowerCase()}`;
  const match = term.startsWith("@") ? handleMatch : or(handleMatch,
    ilike(users.name, `%${term.replace(/[\\%_]/g, "\\$&")}%`));
  return getDb().select(guestFields).from(users)
    .where(and(eligibleGuest(hostId), match))
    .orderBy(users.name, users.id)
    .limit(8);
}

export async function canSelectGuest(hostId: string, guestId: string): Promise<boolean> {
  const [row] = await getDb().select({ id: users.id }).from(users)
    .where(and(eligibleGuest(hostId), eq(users.id, guestId))).limit(1);
  return Boolean(row);
}

/** The members who asked for this place's contact, newest first: who it was likely let to. */
export async function guestCandidates(listingId: number, hostId: string): Promise<Omit<Person, "telegramHandle">[]> {
  const rows = await getDb()
    .select({
      ...guestFields,
      last: sql<number>`max(${contactReveals.revealedAt})`,
    })
    .from(contactReveals)
    .innerJoin(users, eq(users.id, contactReveals.viewerId))
    .where(and(eq(contactReveals.listingId, listingId), eligibleGuest(hostId)))
    .groupBy(users.id, users.name, users.image)
    .orderBy(desc(sql`max(${contactReveals.revealedAt})`));
  return rows.map(({ last: _last, ...p }) => p);
}

export type GuestChoice =
  | { kind: "member"; id: string }
  | { kind: "outside" }
  | { kind: "unsaid" };

/** Record who's staying when a place is marked taken. Returns the stay's id. */
export async function recordStay(
  listingId: number, hostId: string, guest: GuestChoice, endsOn: number | null,
  db: Executor = getDb(), startsOn: number | null = null, arrangementId = randomUUID(),
): Promise<number> {
  const [listing] = await db.select({ title: listings.title }).from(listings)
    .where(and(eq(listings.id, listingId), eq(listings.hostId, hostId))).limit(1);
  if (!listing) throw new Error("Not your listing");
  const [row] = await db.insert(stays).values({
    listingId,
    listingTitle: listing.title,
    hostId,
    guestId: guest.kind === "member" ? guest.id : null,
    guestOutside: guest.kind === "outside",
    startsOn, endsOn, arrangementId,
  }).returning({ id: stays.id });
  // The guest may have told us about the same stay already. Other dates of theirs stay open for the host's answer.
  if (guest.kind === "member") {
    const same = sql`(${startsOn}::integer IS NULL OR ((p->>'startDay')::integer < coalesce(${endsOn}::integer, ${startsOn}::integer + 1)
      AND coalesce((p->>'endDay')::integer, (p->>'startDay')::integer + 1) > ${startsOn}::integer))`;
    const claims = sql`host_id = ${hostId} AND guest_id = ${guest.id} AND listing_id = ${listingId} AND answer IS DISTINCT FROM 'confirmed'
      AND EXISTS (SELECT 1 FROM jsonb_array_elements(periods) p WHERE ${same})`;
    await db.execute(sql`UPDATE stay_claims SET answer = 'confirmed', answered_by = 'host', answered_at = now(), arrangement_id = ${arrangementId}
      WHERE ${claims} AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(periods) p WHERE NOT ${same})`);
    await db.execute(sql`UPDATE stay_claims SET periods = (SELECT jsonb_agg(p) FROM jsonb_array_elements(periods) p WHERE NOT ${same}) WHERE ${claims}`);
  }
  return row.id;
}

const host = alias(users, "host");
const guest = alias(users, "guest");

export interface StayForReview {
  id: number;
  listingTitle: string;
  endsOn: number | null;
  arrangementId: string | null;
  cancelledAt: Date | null;
  /** The person this user would review. */
  other: Person & { profileSticker: (typeof users.$inferSelect)["profileSticker"] };
  /** This user was the host (and reviews the guest), or the guest. */
  asHost: boolean;
}

/** A stay this user took part in, with a member on the other side, or null. */
export async function stayForReview(stayId: number, userId: string): Promise<StayForReview | null> {
  const [row] = await getDb()
    .select({
      id: stays.id, listingTitle: stays.listingTitle, endsOn: stays.endsOn, arrangementId: stays.arrangementId, cancelledAt: stays.cancelledAt,
      hostId: stays.hostId, guestId: stays.guestId,
      hostName: host.name, hostImage: host.image, hostHandle: host.telegramHandle, hostSticker: host.profileSticker,
      guestName: guest.name, guestImage: guest.image, guestHandle: guest.telegramHandle, guestSticker: guest.profileSticker,
    })
    .from(stays)
    .innerJoin(host, eq(host.id, stays.hostId))
    .leftJoin(guest, eq(guest.id, stays.guestId))
    .where(eq(stays.id, stayId))
    .limit(1);
  if (!row || !row.guestId) return null;
  if (row.hostId !== userId && row.guestId !== userId) return null;
  const asHost = row.hostId === userId;
  return {
    id: row.id, listingTitle: row.listingTitle, endsOn: row.endsOn, arrangementId: row.arrangementId, cancelledAt: row.cancelledAt, asHost,
    other: asHost
      ? { id: row.guestId, name: row.guestName, image: row.guestImage, telegramHandle: row.guestHandle, profileSticker: row.guestSticker }
      : { id: row.hostId, name: row.hostName, image: row.hostImage, telegramHandle: row.hostHandle, profileSticker: row.hostSticker },
  };
}

/** Reviews can be written once the stay has ended (or right away if no end was given). */
export function reviewOpen(stay: { endsOn: number | null }, today = todayInBerlin()): boolean {
  return stay.endsOn === null || stay.endsOn <= today;
}

/** Stays this user can review and hasn't yet, newest first. */
export async function reviewsToWrite(userId: string): Promise<StayForReview[]> {
  // Reviews are off during the pilot (P0-F): nothing to write, data kept.
  if (!reviewsEnabled()) return [];
  const today = todayInBerlin();
  const rows = await getDb()
    .select({ id: stays.id })
    .from(stays)
    .leftJoin(reviews, and(eq(reviews.stayId, stays.id), eq(reviews.authorId, userId)))
    .where(and(
      sql`${stays.guestId} IS NOT NULL`,
      or(eq(stays.hostId, userId), eq(stays.guestId, userId)),
      or(isNull(stays.endsOn), lte(stays.endsOn, today)),
      isNull(reviews.id),
      isNull(stays.arrangementId),
    ))
    .orderBy(desc(stays.createdAt));
  const out: StayForReview[] = [];
  for (const r of rows) {
    const stay = await stayForReview(r.id, userId);
    if (stay) out.push(stay);
  }
  return out;
}

export async function hasReviewed(stayId: number, authorId: string): Promise<boolean> {
  const [row] = await getDb().select({ id: reviews.id }).from(reviews)
    .where(and(eq(reviews.stayId, stayId), eq(reviews.authorId, authorId))).limit(1);
  return Boolean(row);
}

/** Save a review of the other person in a stay. Returns its id. */
export async function saveReview(stay: StayForReview, authorId: string, body: string): Promise<number> {
  const [row] = await getDb().insert(reviews).values({
    stayId: stay.id, authorId, subjectId: stay.other.id, body,
  }).returning({ id: reviews.id });
  return row.id;
}

export interface ReviewShown {
  id: number;
  body: string;
  createdAt: Date;
  listingTitle: string;
  /** The author was this stay's host (so the subject was the guest). */
  byHost: boolean;
  author: Person;
}

/** Reviews about this person, newest first. */
export async function reviewsAbout(userId: string): Promise<ReviewShown[]> {
  // Reviews are off during the pilot (P0-F): none shown, data kept.
  if (!reviewsEnabled()) return [];
  const author = alias(users, "author");
  const rows = await getDb()
    .select({
      id: reviews.id, body: reviews.body, createdAt: reviews.createdAt,
      listingTitle: stays.listingTitle, hostId: stays.hostId,
      authorId: author.id, authorName: author.name, authorImage: author.image, authorHandle: author.telegramHandle,
    })
    .from(reviews)
    .innerJoin(stays, eq(stays.id, reviews.stayId))
    .innerJoin(author, eq(author.id, reviews.authorId))
    .where(and(eq(reviews.subjectId, userId), isNull(reviews.arrangementId)))
    .orderBy(desc(reviews.createdAt));
  return rows.map((r) => ({
    id: r.id, body: r.body, createdAt: r.createdAt, listingTitle: r.listingTitle,
    byHost: r.hostId === r.authorId,
    author: { id: r.authorId, name: r.authorName, image: r.authorImage, telegramHandle: r.authorHandle },
  }));
}

/** Stays that ended before today whose people haven't been asked for a review yet. */
export async function staysDueForReviewRequest(today = todayInBerlin()) {
  return getDb().select({ id: stays.id, hostId: stays.hostId, guestId: stays.guestId, listingTitle: stays.listingTitle })
    .from(stays)
    .where(and(sql`${stays.guestId} IS NOT NULL`, isNull(stays.reviewRequestedAt), isNull(stays.arrangementId), lte(stays.endsOn, today - 1)));
}

export async function markReviewRequested(stayId: number) {
  await getDb().update(stays).set({ reviewRequestedAt: new Date() }).where(eq(stays.id, stayId));
}
