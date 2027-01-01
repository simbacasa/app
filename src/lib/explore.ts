import { readUtilityStatus } from "./utilities";
import { mergeTypedHomeFeatures } from "./property-details";
import { readFixedStayPrice } from "./pricing";
import { listingPhotoGroups } from "./listing-photo-groups";
import { liveOfferFilter } from "./post-discovery";
import { and, desc, eq, getTableColumns, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { listingPhotos, listings, users } from "@/db/schema";
import { areaOf, areaPoint } from "./visibility";
import { overviewAvailability, type ShowcaseHome } from "./showcase";
import type { Block } from "./matching";

/** A published home for Explore: the noticeboard card plus what the fit meter needs. */
export interface ExploreHome extends ShowcaseHome {
  swapOnly: boolean;
  // Required, though optional on the card: a home without them would show and filter by rent alone.
  mandatoryCosts: typeof listings.$inferSelect.mandatoryCosts;
  utilityStatus: typeof listings.$inferSelect.utilityStatus;
  recurringMandatoryCost: typeof listings.$inferSelect.recurringMandatoryCost;
  oneTimeMandatoryCostCents: typeof listings.$inferSelect.oneTimeMandatoryCostCents;
  /** The viewer's own home. */
  own: boolean;
  neighbourhood: string | null;
  city: string; country: string; lat: number; lng: number;
  propertyDetails: typeof listings.$inferSelect.propertyDetails;
  utilitiesIncluded: boolean | null; anmeldung: boolean; petsAllowed: boolean; flintaOnly: boolean;
  blocks: Block[]; minNights: number | null; maxNights: number | null; maxGuests: number | null;
  priceNightCents: number | null; priceWeekCents: number | null; priceMonthCents: number | null;
}

/** Null when the host didn't say, so the price isn't marked as having extra costs. */
function utilitiesIncluded(row: Pick<typeof listings.$inferSelect, "utilityStatus" | "utilitiesIncluded">) {
  const status = readUtilityStatus(row.utilityStatus, row.utilitiesIncluded);
  return status === null ? null : status === "included";
}

// Explore compares every home but shows a few, so the long and private fields stay in the database.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const { description, privateAddress, location, correctionBaseline, ...homeFields } = getTableColumns(listings);

/** Every eligible published home, newest first, with its cover photo. */
export async function exploreHomes(viewerId?: string, filter = liveOfferFilter()): Promise<ExploreHome[]> {
  const db = getDb();
  const eligible = await db.select({ listing: homeFields }).from(listings).innerJoin(users, eq(listings.hostId, users.id)).where(filter)
    .orderBy(desc(listings.createdAt), desc(listings.id));
  const rows = eligible.map(({ listing }) => listing);
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const [photos, { blocks, tentative }] = await Promise.all([
    db.select({ listingId: listingPhotos.listingId, key: listingPhotos.r2Key }).from(listingPhotos)
      .where(and(inArray(listingPhotos.listingId, ids), eq(listingPhotos.sortOrder, 0)))
      .orderBy(listingPhotos.listingId, listingPhotos.sortOrder, listingPhotos.id),
    overviewAvailability(ids),
  ]);
  const galleries = listingPhotoGroups(photos);
  return rows.map((r) => ({
    id: r.id, own: r.hostId === viewerId, title: r.title, neighbourhood: r.neighbourhood, summary: r.summary, area: areaOf(r.address, r.city, r.neighbourhood), coverPhotoKey: galleries.get(r.id)?.[0] ?? null,
    fixedStayPrice: readFixedStayPrice(r), pricePerNightCents: r.pricePerNightCents, priceMonthCents: r.priceMonthCents, currency: r.currency, swapOnly: r.swapOnly,
    mandatoryCosts: r.mandatoryCosts, utilityStatus: r.utilityStatus, recurringMandatoryCost: r.recurringMandatoryCost, oneTimeMandatoryCostCents: r.oneTimeMandatoryCostCents,
    roomType: r.roomType, flatmateCount: r.flatmateCount, createdAt: Number(r.createdAt), city: r.city, country: r.country, ...areaPoint(r),
    propertyDetails: mergeTypedHomeFeatures(r.propertyDetails, r), utilitiesIncluded: utilitiesIncluded(r), anmeldung: r.anmeldung,
    petsAllowed: r.petsAllowed, flintaOnly: r.flintaOnly,
    blocks: blocks.get(r.id) ?? [], openEndedStartDay: r.openEndedStartDay, tentativeDays: tentative.get(r.id) ?? [], minNights: r.minNights, maxNights: r.maxNights, maxGuests: r.maxGuests,
    priceNightCents: r.priceNightCents, priceWeekCents: r.priceWeekCents,
  }));
}

/** All photos of these homes, for the cards on screen. */
export async function homeGalleries(ids: number[]) {
  if (!ids.length) return new Map<number, string[]>();
  return listingPhotoGroups(await getDb().select({ listingId: listingPhotos.listingId, key: listingPhotos.r2Key }).from(listingPhotos)
    .where(inArray(listingPhotos.listingId, ids)).orderBy(listingPhotos.listingId, listingPhotos.sortOrder, listingPhotos.id));
}
