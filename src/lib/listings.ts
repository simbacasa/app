import { emptyPropertyDetails, mergeTypedHomeFeatures, retainedHomeFeatures, type HomeAmenity } from "./property-details";
import type { GeocodeResult } from "./geo";
import { readFixedStayPrice } from "./pricing";
import { readUtilityStatus, type UtilityStatus } from "./utilities";
/**
 * Listing reads and writes.
 *
 * Every write that touches availability goes through mergeBlocks() and
 * pruneFlexibleDays(): matching assumes stored blocks are maximal contiguous
 * runs, and SQLite cannot enforce that itself.
 */
import { eq, and, desc, getTableColumns, sql } from "drizzle-orm";
import { getDb, getSql } from "@/db";
import {
  listings, listingCities, listingNeighbourhoods, availabilityBlocks, flexibleDays, listingPhotos, users, type Listing,
} from "@/db/schema";
import { mergeBlocks, pruneFlexibleDays, lastAvailableDay } from "./blocks";
import { cheapestPerNightCents } from "./pricing";
import { toDayNumber, todayInBerlin } from "./dates";
import { currencyFor } from "./currency";
import type { ListingInput } from "./validation";
import { MAX_ACTIVE_LISTINGS, TOO_MANY_LISTINGS } from "./listing-rules";

export { MAX_ACTIVE_LISTINGS, TOO_MANY_LISTINGS };
import type { Block } from "./matching";
import { countActiveOffers, type Executor } from "./post-limits";

/**
 * How many published listings this host has, leaving one out (when editing it).
 * For display only: the enforced check is publishWithinLimit() in post-limits.ts.
 */
export async function activeListingCount(hostId: string, exceptId?: number): Promise<number> {
  return countActiveOffers(getDb(), hostId, exceptId);
}

export interface FullListing {
  id: number;
  hostId: string;
  title: string;
  description: string | null;
  summary: string | null;
  correctionBaseline: Listing["correctionBaseline"];
  swapDestination: string | null;
  address: string;
  cityId: number | null;
  neighbourhood: string | null;
  city: string;
  country: string;
  currency: string;
  lat: number;
  lng: number;
  fixedStayPrice: Listing["fixedStayPrice"];
  priceNightCents: number | null;
  priceWeekCents: number | null;
  priceMonthCents: number | null;
  pricePerNightCents: number;
  roomType: "whole_flat" | "shared";
  flatmateCount: number | null;
  maxGuests: number | null;
  flintaOnly: boolean;
  depositCents: number;
  propertyDetails: Listing["propertyDetails"];
  utilitiesIncluded: boolean | null;
  utilityStatus: UtilityStatus | null;
  mandatoryCosts: string | null;
  anmeldung: boolean;
  petsAllowed: boolean;
  minNights: number | null;
  maxNights: number | null;
  status: string;
  pausedReason: Listing["pausedReason"];
  telegramMessageId: number | null;
  blocks: Block[];
  flexibleDays: number[];
  photoKeys: string[];
  host: { id: string; name: string | null; image: string | null; idChecked: boolean };
  /** When it was posted (ms since epoch). */
  createdAt: number;
}

// These views use latitude and longitude. Leave the PostGIS geography to spatial queries.
const { location: _spatialLocation, ...listingReadFields } = getTableColumns(listings);

export async function getListing(id: number, db: Executor = getDb()): Promise<FullListing | null> {

  const rows = await db
    .select({
      listing: listingReadFields,
      host: { id: users.id, name: users.name, image: users.image, idCheckStatus: users.idCheckStatus },
    })
    .from(listings)
    .innerJoin(users, eq(listings.hostId, users.id))
    .where(eq(listings.id, id))
    .limit(1);

  if (rows.length === 0) return null;
  const { listing: l, host } = rows[0];

  const [blocks, flex, photos] = await Promise.all([
    db.select().from(availabilityBlocks).where(eq(availabilityBlocks.listingId, id))
      .orderBy(availabilityBlocks.startDay),
    db.select().from(flexibleDays).where(eq(flexibleDays.listingId, id)),
    db.select().from(listingPhotos).where(eq(listingPhotos.listingId, id))
      .orderBy(listingPhotos.sortOrder),
  ]);

  return {
    id: l.id, hostId: l.hostId, title: l.title, description: l.description, summary: l.summary, correctionBaseline: l.correctionBaseline,
    swapDestination: l.swapDestination,
    address: l.address, cityId: l.cityId, neighbourhood: l.neighbourhood, city: l.city, country: l.country, currency: l.currency, lat: l.lat, lng: l.lng,
    fixedStayPrice: l.pausedReason === "pricing_review" ? null : readFixedStayPrice(l),
    priceNightCents: l.priceNightCents, priceWeekCents: l.priceWeekCents,
    priceMonthCents: l.priceMonthCents, pricePerNightCents: l.pricePerNightCents,
    roomType: l.roomType, flatmateCount: l.flatmateCount, maxGuests: l.maxGuests,
    flintaOnly: l.flintaOnly, depositCents: l.depositCents,
    propertyDetails: mergeTypedHomeFeatures(l.smokingIndoors === null ? l.propertyDetails : {
      ...(l.propertyDetails ?? emptyPropertyDetails), smoking: l.smokingIndoors ? "Allowed" : "Not allowed",
    }, l),
    utilitiesIncluded: l.utilitiesIncluded, utilityStatus: readUtilityStatus(l.utilityStatus, l.utilitiesIncluded), mandatoryCosts: l.mandatoryCosts,
    anmeldung: l.anmeldung, petsAllowed: l.petsAllowed,
    minNights: l.minNights, maxNights: l.maxNights, status: l.status,
    pausedReason: l.pausedReason,
    telegramMessageId: l.telegramMessageId,
    blocks: blocks.map((b) => ({ startDay: b.startDay, endDay: b.endDay })),
    flexibleDays: flex.map((f) => f.day).sort((a, b) => a - b),
    photoKeys: photos.map((p) => p.r2Key),
    host: { id: host.id, name: host.name, image: host.image, idChecked: host.idCheckStatus === "verified" },
    createdAt: Number(l.createdAt),
  };
}

/** A host's own listings, newest first. */
export async function getListingsByHost(hostId: string) {
  const db = getDb();
  const rows = await db.select({ listing: listingReadFields }).from(listings)
    .where(eq(listings.hostId, hostId))
    .orderBy(desc(listings.updatedAt));

  const today = todayInBerlin();
  return Promise.all(rows.map(async ({ listing: l }) => {
    const blocks = await db.select().from(availabilityBlocks)
      .where(eq(availabilityBlocks.listingId, l.id)).orderBy(availabilityBlocks.startDay);
    const last = lastAvailableDay(blocks.map((b) => ({ startDay: b.startDay, endDay: b.endDay })));
    return { ...l, blocks, expired: last !== null && last <= today, lastDay: last };
  }));
}

/** Insert or update a listing, normalising availability along the way. */
export async function saveListing(
  input: ListingInput,
  geo: Omit<GeocodeResult, "displayName"> & { displayName?: string },
  hostId: string,
  existingId?: number,
  db: Executor = getDb(),
): Promise<number> {
  const now = Date.now();

  const blocks = mergeBlocks(
    input.blocks.map((b) => ({ startDay: toDayNumber(b.start), endDay: toDayNumber(b.end) })),
  );
  const fixedStayPrice = input.fixedStayCents == null ? null : { cents: input.fixedStayCents, ...blocks[0] };
  const flex = pruneFlexibleDays(input.flexibleDays.map(toDayNumber), blocks);

  let cityId: number | null = null;
  let neighbourhoodId: number | null = null;
  const place = geo.publicLocation;
  if (place?.cityProviderId) {
    const [city] = await db.insert(listingCities).values({
      providerId: place.cityProviderId, name: geo.city, country: geo.country, lat: place.cityLat, lng: place.cityLng,
    }).onConflictDoUpdate({ target: listingCities.providerId, set: { name: geo.city } }).returning();
    cityId = city.id;
    if (place.neighbourhood) {
      const [area] = await db.insert(listingNeighbourhoods).values({ cityId, name: place.neighbourhood })
        .onConflictDoUpdate({
          target: [listingNeighbourhoods.cityId, listingNeighbourhoods.name],
          set: { name: place.neighbourhood },
        }).returning();
      neighbourhoodId = area.id;
    }
  }

  const properties = input.propertyDetails;
  const featureColumns = Object.fromEntries(retainedHomeFeatures.map(key => [
    key, properties === undefined ? undefined
      : properties?.featureFlags && key in properties.featureFlags
        ? properties.featureFlags[key] ?? null
        : properties?.amenities.includes(key) ? true : null,
  ])) as Record<HomeAmenity, boolean | null | undefined>;

  const values = {
    hostId,
    title: input.title,
    description: input.description ?? null,
    summary: input.summary || null,
    swapDestination: input.swapDestination,
    address: place ? geo.displayName ?? geo.city : input.address,
    ...(place ? { cityId, neighbourhoodId, neighbourhood: place.neighbourhood, locationIsCoarse: true } : {}),
    lat: geo.lat,
    lng: geo.lng,
    city: geo.city,
    country: geo.country,
    // Prices are entered in the currency of the place's country.
    currency: currencyFor(geo.country),
    // Kept in step with lat/lng; this is the column distance queries use.
    location: { lat: geo.lat, lng: geo.lng },
    fixedStayPrice,
    fixedStayCents: fixedStayPrice?.cents ?? null,
    fixedStayStartDay: fixedStayPrice?.startDay ?? null,
    fixedStayEndDay: fixedStayPrice?.endDay ?? null,
    priceNightCents: input.priceNightCents,
    priceWeekCents: input.priceWeekCents,
    priceMonthCents: input.priceMonthCents,
    // Cheapest rate per night, so budget filters are one indexed compare.
    pricePerNightCents: cheapestPerNightCents({ ...input, fixedStayPrice }),
    roomType: input.roomType,
    flatmateCount: input.flatmateCount,
    maxGuests: input.maxGuests,
    flintaOnly: input.flintaOnly,
    depositCents: input.depositCents,
    propertyDetails: properties,
    smokingIndoors: properties === undefined ? undefined : properties?.smoking === "Allowed" ? true : properties?.smoking === "Not allowed" ? false : null,
    furnishing: properties === undefined ? undefined : properties?.furnishing ?? null,
    ...featureColumns,
    utilityStatus: input.utilityStatus,
    utilitiesIncluded: input.utilityStatus === undefined ? input.utilitiesIncluded : input.utilityStatus === null ? null : input.utilityStatus === "included",
    mandatoryCosts: input.mandatoryCosts,
    // Registering your address is a German thing.
    anmeldung: input.anmeldung && geo.country === "DE",
    petsAllowed: input.petsAllowed,
    minNights: input.minNights,
    maxNights: input.maxNights,
    status: "published" as const,
    pausedReason: null,
    updatedAt: now,
  };

  let id: number;
  if (existingId) {
    const [storedBlocks, storedFlex] = await Promise.all([
      db.select().from(availabilityBlocks).where(eq(availabilityBlocks.listingId, existingId)),
      db.select({ day: flexibleDays.day }).from(flexibleDays).where(eq(flexibleDays.listingId, existingId)),
    ]);
    const previousBlocks = mergeBlocks(storedBlocks);
    const previousFlex = pruneFlexibleDays(storedFlex.map(({ day }) => day), previousBlocks);
    const datesChanged = blocks.length !== previousBlocks.length || blocks.some((block, index) =>
      block.startDay !== previousBlocks[index].startDay || block.endDay !== previousBlocks[index].endDay)
      || flex.length !== previousFlex.length || flex.some((day, index) => day !== previousFlex[index]);
    await db.update(listings).set({
      ...values,
      ...(place ? { privateAddress: sql`coalesce(${listings.privateAddress}, CASE WHEN NOT ${listings.locationIsCoarse} THEN ${listings.address} END)` } : {}),
      ...(datesChanged ? { availabilityConfirmedAt: new Date(now), matchChangedAt: now } : {}),
    }).where(eq(listings.id, existingId));
    id = existingId;
  } else {
    const inserted = await db.insert(listings)
      .values({ ...values, createdAt: now })
      .returning({ id: listings.id });
    id = inserted[0].id;
  }

  // Availability is replaced wholesale — simpler and safer than diffing.
  await db.delete(availabilityBlocks).where(eq(availabilityBlocks.listingId, id));
  if (blocks.length > 0) {
    await db.insert(availabilityBlocks)
      .values(blocks.map((b) => ({ listingId: id, startDay: b.startDay, endDay: b.endDay })));
  }

  await db.delete(flexibleDays).where(eq(flexibleDays.listingId, id));
  if (flex.length > 0) {
    await db.insert(flexibleDays).values(flex.map((day) => ({ listingId: id, day })));
  }

  await db.delete(listingPhotos).where(eq(listingPhotos.listingId, id));
  if (input.photoKeys.length > 0) {
    await db.insert(listingPhotos).values(
      input.photoKeys.map((r2Key, i) => ({ listingId: id, r2Key, sortOrder: i, createdAt: now })),
    );
  }

  return id;
}

export async function setListingStatus(
  id: number, hostId: string, status: "published" | "taken" | "archived",
  db: Executor = getDb(),
) {
  await db.update(listings)
    .set({ status, updatedAt: Date.now() })
    .where(and(eq(listings.id, id), eq(listings.hostId, hostId)));
}

/**
 * Hide listings whose availability has entirely passed.
 *
 * Cheaper and more predictable than filtering on every search, and it means a
 * host sees their own listing marked expired rather than silently vanishing.
 */
export async function expireStaleListings(): Promise<number[]> {
  const today = todayInBerlin();
  const rows = await getSql()`
    UPDATE listings SET status = 'archived', updated_at = ${Date.now()}
    WHERE status = 'published'
      AND NOT EXISTS (
        SELECT 1 FROM availability_blocks b
        WHERE b.listing_id = listings.id AND b.end_day > ${today}
      )
    RETURNING id
  `;
  return rows.map((r) => Number(r.id));
}
