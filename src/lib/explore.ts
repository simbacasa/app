import { liveOfferFilter } from "./post-discovery";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { availabilityBlocks, listingPhotos, listings, users } from "@/db/schema";
import { areaOf } from "./visibility";
import type { ShowcaseHome } from "./showcase";
import type { Block } from "./matching";

/** A published home for Explore: the noticeboard card plus what the fit meter needs. */
export interface ExploreHome extends ShowcaseHome {
  city: string; country: string;
  blocks: Block[]; minNights: number | null; maxNights: number | null; maxGuests: number;
  priceNightCents: number | null; priceWeekCents: number | null; priceMonthCents: number | null;
}

/** Every published home with a cover photo, newest first. */
export async function exploreHomes(): Promise<ExploreHome[]> {
  const db = getDb();
  const eligible = await db.select({ listing: listings }).from(listings).innerJoin(users, eq(listings.hostId, users.id)).where(liveOfferFilter())
    .orderBy(desc(listings.createdAt), desc(listings.id));
  const rows = eligible.map(({ listing }) => listing);
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const [photos, blocks] = await Promise.all([
    db.select({ listingId: listingPhotos.listingId, key: listingPhotos.r2Key }).from(listingPhotos)
      .where(and(inArray(listingPhotos.listingId, ids), eq(listingPhotos.sortOrder, 0))),
    db.select().from(availabilityBlocks).where(inArray(availabilityBlocks.listingId, ids)),
  ]);
  const cover = new Map(photos.map((p) => [p.listingId, p.key]));
  const byListing = new Map<number, Block[]>();
  for (const b of blocks) byListing.set(b.listingId, [...(byListing.get(b.listingId) ?? []), { startDay: b.startDay, endDay: b.endDay }]);
  return rows.filter((r) => cover.has(r.id)).map((r) => ({
    id: r.id, title: r.title, area: areaOf(r.address, r.city), coverPhotoKey: cover.get(r.id)!,
    pricePerNightCents: r.pricePerNightCents, priceMonthCents: r.priceMonthCents, currency: r.currency,
    roomType: r.roomType, createdAt: Number(r.createdAt), city: r.city, country: r.country,
    blocks: byListing.get(r.id) ?? [], minNights: r.minNights, maxNights: r.maxNights, maxGuests: r.maxGuests,
    priceNightCents: r.priceNightCents, priceWeekCents: r.priceWeekCents,
  }));
}
