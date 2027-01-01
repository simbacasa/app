import { and, asc, eq, gt, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { availabilityBlocks, housingRequests, listingPhotos, listings, users } from "@/db/schema";
import { advertisedPrice, swapOnlyText } from "./accommodation-cost";
import { rentalDateRange, todayInBerlin } from "./dates";
import { homeTypeCopy, publishedSearchHomeTypes } from "./home-type-copy";
import { formatOpenEnded } from "./open-ended-availability";
import { liveOfferFilter, liveSearchFilter } from "./post-discovery";
import type { Executor } from "./post-limits";
import { formatRate, readFixedStayPrice } from "./pricing";
import { looksLikeAddress } from "./property-address";
import type { CoverFraming } from "./property-details";
import { formatRequestedPeriods, requestPeriods } from "./request-periods";

export type SharedPostKind = "offer" | "search";
export type SharedPost = {
  city: string; country: string; version: number; framing?: CoverFraming | null;
  title: string; place: string; type: string; dates: string; duration: string | null;
  price: string | null; qualification: string | null; people: string | null; swap: boolean; swapOnly?: boolean; cover: string | null;
};

export function parseSharedPostKind(kind: string): SharedPostKind | null {
  return kind === "offer" || kind === "search" ? kind : null;
}

export function sharedPostPath(kind: SharedPostKind, id: number) {
  return `/share/${kind}/${id}`;
}

export function sharedPostCoverPath(id: number) {
  return `/api/shared-cover/${id}`;
}

export function memberPostPath(kind: SharedPostKind, id: number) {
  return kind === "offer" ? `/listing/${id}` : `/requests/${id}`;
}

function duration(min: number | null, max: number | null) {
  if (min && max && min === max) return `${min} ${min === 1 ? "night" : "nights"}`;
  if (min && max) return `${min}–${max} nights`;
  if (min) return `Minimum ${min} ${min === 1 ? "night" : "nights"}`;
  return max ? `Up to ${max} ${max === 1 ? "night" : "nights"}` : null;
}

export async function activeSharedPostOwner(kind: SharedPostKind, id: number, db: Executor = getDb()) {
  const [row] = kind === "offer"
    ? await db.select({ id: users.id }).from(listings).innerJoin(users, eq(listings.hostId, users.id))
      .where(and(eq(listings.id, id), eq(listings.allowPublicSharing, true), liveOfferFilter())).limit(1)
    : await db.select({ id: users.id }).from(housingRequests).innerJoin(users, eq(housingRequests.seekerId, users.id))
      .where(and(eq(housingRequests.id, id), eq(housingRequests.allowPublicSharing, true), liveSearchFilter())).limit(1);
  return row?.id ?? null;
}

/** The live posts among these, each with whether its owner turned the public link on. */
export async function shareablePosts(offers: number[], searches: number[]) {
  const db = getDb();
  const [home, people] = await Promise.all([
    offers.length ? db.select({ id: listings.id, isPublic: listings.allowPublicSharing }).from(listings).innerJoin(users, eq(listings.hostId, users.id))
      .where(and(inArray(listings.id, offers), liveOfferFilter())) : [],
    searches.length ? db.select({ id: housingRequests.id, isPublic: housingRequests.allowPublicSharing }).from(housingRequests).innerJoin(users, eq(housingRequests.seekerId, users.id))
      .where(and(inArray(housingRequests.id, searches), liveSearchFilter())) : [],
  ]);
  return { offer: new Map(home.map(row => [row.id, row.isPublic])), search: new Map(people.map(row => [row.id, row.isPublic])) };
}

/** Turn the public link of one's own post on or off. Nothing else about the post changes. */
export async function setPublicSharing(kind: SharedPostKind, id: number, ownerId: string, isPublic: boolean) {
  const db = getDb();
  const rows = kind === "offer"
    ? await db.update(listings).set({ allowPublicSharing: isPublic })
      .where(and(eq(listings.id, id), eq(listings.hostId, ownerId))).returning({ id: listings.id })
    : await db.update(housingRequests).set({ allowPublicSharing: isPublic })
      .where(and(eq(housingRequests.id, id), eq(housingRequests.seekerId, ownerId))).returning({ id: housingRequests.id });
  return rows.length > 0;
}

/** Resolve the current active cover by post ID. Never accept a storage key from a public caller. */
export async function sharedCoverKey(id: number, db: Executor = getDb()) {
  const [row] = await db.select({ key: listingPhotos.r2Key }).from(listings)
    .innerJoin(users, eq(listings.hostId, users.id))
    .innerJoin(listingPhotos, eq(listings.id, listingPhotos.listingId))
    .where(and(eq(listings.id, id), eq(listings.allowPublicSharing, true), liveOfferFilter()))
    .orderBy(asc(listingPhotos.sortOrder), asc(listingPhotos.id)).limit(1);
  return row?.key ?? null;
}

async function loadOfferPreview(id: number, audience: "public" | "search-alert", today: number, db: Executor) {
  const [offer] = await db.select({
    publicSharing: listings.allowPublicSharing, title: listings.title, city: listings.city, country: listings.country, neighbourhood: listings.neighbourhood,
    version: listings.updatedAt, framing: sql<CoverFraming | null>`${listings.propertyDetails}->'coverFraming'`,
    type: listings.roomType, guests: listings.maxGuests, swap: sql<boolean>`coalesce(${listings.swapDestination}, '') <> ''`,
    swapOnly: listings.swapOnly, open: listings.openEndedStartDay, min: listings.minNights, max: listings.maxNights,
    currency: listings.currency, fixedStayCents: listings.fixedStayCents,
    fixedStayStartDay: listings.fixedStayStartDay, fixedStayEndDay: listings.fixedStayEndDay,
    priceNightCents: listings.priceNightCents, priceWeekCents: listings.priceWeekCents, priceMonthCents: listings.priceMonthCents,
    mandatoryCosts: listings.mandatoryCosts, utilityStatus: listings.utilityStatus, utilitiesIncluded: listings.utilitiesIncluded,
    recurringMandatoryCost: listings.recurringMandatoryCost, oneTimeMandatoryCostCents: listings.oneTimeMandatoryCostCents,
  }).from(listings).innerJoin(users, eq(listings.hostId, users.id))
    .where(and(eq(listings.id, id), audience === "public" ? eq(listings.allowPublicSharing, true) : undefined, liveOfferFilter(today))).limit(1);
  if (!offer) return null;
  const blocks = await db.select({ start: availabilityBlocks.startDay, end: availabilityBlocks.endDay })
    .from(availabilityBlocks).where(and(eq(availabilityBlocks.listingId, id), gt(availabilityBlocks.endDay, today)))
    .orderBy(asc(availabilityBlocks.startDay));
  const cover = offer.publicSharing ? await sharedCoverKey(id, db) : null;
  const availableNights = offer.open === null && blocks.length === 1 ? blocks[0].end - Math.max(blocks[0].start, today) : null;
  const price = advertisedPrice({ ...offer, fixedStayPrice: readFixedStayPrice(offer) }, offer.currency, "en", true);
  return {
    city: offer.city, country: offer.country, version: offer.version, framing: offer.framing,
    title: offer.title, place: [offer.city, offer.neighbourhood && !looksLikeAddress(offer.neighbourhood) ? offer.neighbourhood : null].filter(Boolean).join(" · "),
    type: homeTypeCopy.en.options[offer.type],
    dates: offer.open === null ? blocks.map(block => rentalDateRange(Math.max(block.start, today), block.end)).join(" · ") : offer.swapOnly ? swapOnlyText(offer.open) : formatOpenEnded(offer.open, null),
    duration: duration(offer.min, offer.max) ?? duration(availableNights, availableNights), price: price.text || null,
    qualification: price.qualification ? "The advertised price may not include all mandatory costs." : null,
    people: offer.guests ? `Up to ${offer.guests} ${offer.guests === 1 ? "person" : "people"}` : null,
    publicSharing: offer.publicSharing, swap: offer.swap, swapOnly: offer.swapOnly, cover: cover ? sharedPostCoverPath(id) : null,
  };
}

/** An opted-in member can receive their match through an authenticated listing link. */
export function loadSearchAlertOffer(id: number) {
  return loadOfferPreview(id, "search-alert", todayInBerlin(), getDb());
}

/** Explicit public projection. Prices, budgets, descriptions, addresses, identity and storage keys stay server-side. */
export async function loadSharedPost(kind: SharedPostKind, id: number, db: Executor = getDb()): Promise<SharedPost | null> {
  const today = todayInBerlin();
  if (kind === "offer") {
    const offer = await loadOfferPreview(id, "public", today, db);
    // Members see the price after signing in.
    return offer && { ...offer, price: null, qualification: null };
  }
  const [search] = await db.select({
    city: housingRequests.city, country: housingRequests.country, version: housingRequests.updatedAt, roomType: housingRequests.roomType, checkIn: housingRequests.checkIn,
    checkOut: housingRequests.checkOut, requestedPeriods: housingRequests.requestedPeriods,
    flexibleDuration: housingRequests.flexibleDuration,
    openEndedMinimumNights: housingRequests.openEndedMinimumNights, guests: housingRequests.guests,
    swap: sql<boolean>`${housingRequests.swapListingId} is not null`,
  }).from(housingRequests).innerJoin(users, eq(housingRequests.seekerId, users.id))
    .where(and(eq(housingRequests.id, id), eq(housingRequests.allowPublicSharing, true), liveSearchFilter(today))).limit(1);
  if (!search) return null;
  const periods = requestPeriods(search).filter(period => period.endDay > today);
  return {
    city: search.city, country: search.country, version: search.version,
    title: `Looking for a home in ${search.city}`, place: search.city, type: publishedSearchHomeTypes.en[search.roomType],
    dates: formatRequestedPeriods({ ...search, requestedPeriods: periods }),
    duration: !search.flexibleDuration && periods.length === 1 ? duration(periods[0].endDay - periods[0].startDay, periods[0].endDay - periods[0].startDay) : null,
    price: null,
    qualification: null, people: `${search.guests} ${search.guests === 1 ? "person" : "people"}`, swap: search.swap, cover: null,
  };
}
