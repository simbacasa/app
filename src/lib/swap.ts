/**
 * LOCAL DRAFT: home swaps. Not approved; see docs/swap-draft.md.
 *
 * A home search can offer one of the seeker's own published listings as a
 * swap (housing_requests.swap_listing_id). From that, search results get:
 *  - "Swap possible" on a listing whose host offers it in an active search;
 *  - "Fits both ways" when the viewer offers a swap, and the host of a result
 *    is looking near the viewer's place at dates that overlap the stay.
 *
 * The matching itself is pure (findBothWays) so it can be tested without a
 * database; the two loaders below are one query each.
 */
import { and, eq } from "drizzle-orm";
import { getDb, getSql } from "@/db";
import { listings } from "@/db/schema";
import { offerMembershipCondition, offerMembershipVisible } from "./publishing-rights";
import { swapAvailableFilter } from "./search-query";
import type { Executor } from "./post-limits";
import { todayInBerlin, formatRange } from "./dates";
import { SEARCH_RADIUS_M } from "./requests";

/** The viewer's own place, offered in one of their active searches. */
export interface SwapOffer {
  listingId: number;
  city: string;
  lat: number;
  lng: number;
  checkIn: number;
  checkOut: number;
}

/** An active search by the host of a listing in the results. */
export interface HostSearch {
  /** The result listing this host shares. */
  listingId: number;
  hostFirstName: string | null;
  city: string;
  cityLat: number;
  cityLng: number;
  checkIn: number;
  checkOut: number;
}

export interface BothWays {
  listingId: number;
  /** One line: who is looking where and when, and that your place is there. */
  reason: string;
}

/** Great-circle distance in metres. Good enough for "same city". */
export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6_371_000;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Whether two half-open day ranges share at least one night. */
export function rangesOverlap(a: { checkIn: number; checkOut: number },
  b: { checkIn: number; checkOut: number }): boolean {
  return a.checkIn < b.checkOut && b.checkIn < a.checkOut;
}

/**
 * Results that fit both ways: the host is looking near one of the viewer's
 * offered places, with dates that overlap the viewer's stay. The radius is
 * the one a posted search uses, so "near" means the same thing everywhere.
 * At most one reason per listing, the first offer that fits.
 */
export function findBothWays(
  offers: SwapOffer[], hostSearches: HostSearch[],
  stay: { checkIn: number; checkOut: number },
): BothWays[] {
  const found = new Map<number, BothWays>();
  for (const s of hostSearches) {
    if (found.has(s.listingId)) continue;
    // Never match your own place with itself.
    if (offers.some((o) => o.listingId === s.listingId)) continue;
    const offer = offers.find((o) =>
      Math.max(o.checkIn, s.checkIn, stay.checkIn) < Math.min(o.checkOut, s.checkOut, stay.checkOut)
      && distanceM({ lat: o.lat, lng: o.lng }, { lat: s.cityLat, lng: s.cityLng }) <= SEARCH_RADIUS_M);
    if (!offer) continue;
    const who = s.hostFirstName ?? "The host";
    found.set(s.listingId, {
      listingId: s.listingId,
      reason: `${who} is looking for a place in ${s.city}, ${formatRange(s.checkIn, s.checkOut)}. Your place is there.`,
    });
  }
  return [...found.values()];
}

/** First name only: the reason line needs no more than that. */
export function firstName(name: string | null): string | null {
  const first = name?.trim().split(/\s+/)[0];
  return first ? first : null;
}

/** Of these listings, the ones offered as a swap directly or in an active search. */
export async function swapListingIds(ids: number[]): Promise<Set<number>> {
  if (ids.length === 0) return new Set();
  const rows = (await getSql().unsafe(
    `SELECT l.id FROM listings l
     WHERE l.id = ANY($1) AND l.status = 'published' AND ${offerMembershipCondition("l", "CURRENT_TIMESTAMP")} AND ${swapAvailableFilter("$2")}`,
    [ids, todayInBerlin()] as never[],
  )) as unknown as { id: number }[];
  return new Set(rows.map((r) => r.id));
}

/** The viewer's own places offered in their active searches (published ones only). */
export async function swapOffersOf(userId: string): Promise<SwapOffer[]> {
  const rows = (await getSql().unsafe(
    `SELECT DISTINCT l.id, l.city, l.lat, l.lng, r.check_in, r.check_out FROM housing_requests r
     JOIN listings l ON l.id = r.swap_listing_id
     WHERE r.seeker_id = $1 AND r.status = 'open' AND r.check_out > $2
       AND l.host_id = $1 AND l.status = 'published' AND ${offerMembershipCondition("l", "CURRENT_TIMESTAMP")}`,
    [userId, todayInBerlin()] as never[],
  )) as unknown as { id: number; city: string; lat: number; lng: number; check_in: number; check_out: number }[];
  return rows.map((r) => ({
    listingId: r.id, city: r.city, lat: r.lat, lng: r.lng, checkIn: r.check_in, checkOut: r.check_out,
  }));
}

/**
 * Active searches whose seeker offers one of these listings as their swap.
 * Only the listing the host chose to offer counts, so a host with several
 * places shows up once, with the place they'd actually swap.
 */
export async function hostSearchesFor(ids: number[], exceptUserId: string): Promise<HostSearch[]> {
  if (ids.length === 0) return [];
  const rows = (await getSql().unsafe(
    `SELECT l.id AS listing_id, u.name, r.city, r.city_lat, r.city_lng, r.check_in, r.check_out
     FROM listings l
     JOIN users u ON u.id = l.host_id
     JOIN housing_requests r ON r.seeker_id = l.host_id AND r.swap_listing_id = l.id
     WHERE l.id = ANY($1) AND l.host_id <> $2 AND l.status = 'published' AND ${offerMembershipCondition("l", "CURRENT_TIMESTAMP")}
       AND u.member_status = 'member' AND NOT u.is_banned
       AND r.status = 'open' AND r.check_out > $3`,
    [ids, exceptUserId, todayInBerlin()] as never[],
  )) as unknown as { listing_id: number; name: string | null; city: string; city_lat: number;
    city_lng: number; check_in: number; check_out: number }[];
  return rows.map((r) => ({
    listingId: r.listing_id, hostFirstName: firstName(r.name), city: r.city,
    cityLat: r.city_lat, cityLng: r.city_lng, checkIn: r.check_in, checkOut: r.check_out,
  }));
}

/** Whether a listing may be offered as a swap by this member: their own, published. */
export async function isOwnPublishedListing(listingId: number, userId: string,
  db: Executor = getDb()): Promise<boolean> {
  const rows = await db.select({ id: listings.id }).from(listings)
    .where(and(eq(listings.id, listingId), eq(listings.hostId, userId), eq(listings.status, "published"), offerMembershipVisible()))
    .limit(1);
  return rows.length > 0;
}

/** A search offered a place that isn't the member's own published listing. */
export class SwapListingError extends Error {
  constructor() { super("Pick one of your own published places for the swap."); }
}

/** The member's own published places, for the swap picker. */
export async function ownPublishedPlaces(userId: string): Promise<{ id: number; title: string; city: string }[]> {
  return getDb().select({ id: listings.id, title: listings.title, city: listings.city }).from(listings)
    .where(and(eq(listings.hostId, userId), eq(listings.status, "published"), offerMembershipVisible()));
}
