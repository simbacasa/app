import { readUtilityStatus } from "./utilities";
import { mergeTypedHomeFeatures } from "./property-details";
import { readFixedStayPrice } from "./pricing";
import { listingPhotoGroups } from "./listing-photo-groups";
import { liveOfferFilter } from "./post-discovery";
import { and, desc, eq, gt, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { availabilityBlocks, listingPhotos, listings, users } from "@/db/schema";
import { areaOf } from "./visibility";
import type { ShowcaseHome } from "./showcase";
import { todayInBerlin } from "./dates";
import type { Block } from "./matching";

/** A published home for Explore: the noticeboard card plus what the fit meter needs. */
export interface ExploreHome extends ShowcaseHome {
  city: string; country: string;
  propertyDetails: typeof listings.$inferSelect.propertyDetails;
  utilitiesIncluded: boolean | null; anmeldung: boolean; petsAllowed: boolean; flintaOnly: boolean;
  blocks: Block[]; minNights: number | null; maxNights: number | null; maxGuests: number;
  priceNightCents: number | null; priceWeekCents: number | null; priceMonthCents: number | null;
}

/** Every published home with a cover photo, newest first. */
export async function exploreHomes(includeGallery = false): Promise<ExploreHome[]> {
  const db = getDb();
  const today = todayInBerlin();
  const eligible = await db.select({ listing: listings }).from(listings).innerJoin(users, eq(listings.hostId, users.id)).where(liveOfferFilter())
    .orderBy(desc(listings.createdAt), desc(listings.id));
  const rows = eligible.map(({ listing }) => listing);
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const [photos, blocks] = await Promise.all([
    db.select({ listingId: listingPhotos.listingId, key: listingPhotos.r2Key }).from(listingPhotos)
      .where(and(inArray(listingPhotos.listingId, ids), includeGallery ? undefined : eq(listingPhotos.sortOrder, 0)))
      .orderBy(listingPhotos.listingId, listingPhotos.sortOrder, listingPhotos.id),
    db.select().from(availabilityBlocks).where(and(inArray(availabilityBlocks.listingId, ids), gt(availabilityBlocks.endDay, today))),
  ]);
  const galleries = listingPhotoGroups(photos);
  const byListing = new Map<number, Block[]>();
  for (const b of blocks) byListing.set(b.listingId, [...(byListing.get(b.listingId) ?? []), { startDay: b.startDay, endDay: b.endDay }]);
  return rows.filter((r) => galleries.has(r.id)).map((r) => ({
    id: r.id, title: r.title, summary: r.summary, area: areaOf(r.address, r.city, r.neighbourhood), coverPhotoKey: galleries.get(r.id)![0], photoKeys: galleries.get(r.id),
    fixedStayPrice: readFixedStayPrice(r), pricePerNightCents: r.pricePerNightCents, priceMonthCents: r.priceMonthCents, currency: r.currency,
    roomType: r.roomType, createdAt: Number(r.createdAt), city: r.city, country: r.country,
    propertyDetails: mergeTypedHomeFeatures(r.propertyDetails, r), utilitiesIncluded: readUtilityStatus(r.utilityStatus, r.utilitiesIncluded) === "included", anmeldung: r.anmeldung,
    petsAllowed: r.petsAllowed, flintaOnly: r.flintaOnly,
    blocks: byListing.get(r.id) ?? [], minNights: r.minNights, maxNights: r.maxNights, maxGuests: r.maxGuests,
    priceNightCents: r.priceNightCents, priceWeekCents: r.priceWeekCents,
  }));
}
