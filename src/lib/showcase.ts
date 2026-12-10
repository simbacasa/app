/**
 * Real homes for brand moments (homepage, Brand Lab): the newest published
 * listings that have a photo. Read-only, public basics only (cover photo,
 * title, area, price, when it was shared): the same things anyone can see
 * on a search result without signing in.
 *
 * Never throws: brand pages must render without a database (local design
 * work, previews without env vars). They fall back to placeholders.
 */
import { liveOfferFilter } from "./post-discovery";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { listings, listingPhotos, users } from "@/db/schema";
import { areaOf } from "./visibility";

export interface ShowcaseHome {
  id: number;
  title: string;
  area: string;
  coverPhotoKey: string;
  pricePerNightCents: number;
  priceMonthCents: number | null;
  currency: string;
  roomType: "whole_flat" | "shared";
  createdAt: number;
}

export async function recentHomes(limit = 6, ids?: number[]): Promise<ShowcaseHome[]> {
  try {
    if (!process.env.DATABASE_URL || ids?.length === 0) return [];
    const db = getDb();
    const rows = await db
      .select({
        id: listings.id, title: listings.title, address: listings.address, city: listings.city,
        pricePerNightCents: listings.pricePerNightCents, priceMonthCents: listings.priceMonthCents,
        currency: listings.currency, roomType: listings.roomType, createdAt: listings.createdAt,
      })
      .from(listings).innerJoin(users, eq(listings.hostId, users.id))
      .where(and(liveOfferFilter(), ids ? inArray(listings.id, ids) : undefined))
      .orderBy(desc(listings.createdAt), desc(listings.id))
      .limit(limit * 3);
    if (rows.length === 0) return [];

    const photos = await db
      .select({ listingId: listingPhotos.listingId, key: listingPhotos.r2Key, sort: listingPhotos.sortOrder })
      .from(listingPhotos)
      .where(and(inArray(listingPhotos.listingId, rows.map((r) => r.id)), eq(listingPhotos.sortOrder, 0)));
    const cover = new Map(photos.map((p) => [p.listingId, p.key]));

    return rows
      .filter((r) => cover.has(r.id))
      .slice(0, limit)
      .map((r) => ({
        id: r.id, title: r.title, area: areaOf(r.address, r.city),
        coverPhotoKey: cover.get(r.id)!, pricePerNightCents: r.pricePerNightCents,
        priceMonthCents: r.priceMonthCents, currency: r.currency, roomType: r.roomType,
        createdAt: Number(r.createdAt),
      }));
  } catch {
    return [];
  }
}


export async function getNoticeboard(location: string | undefined, limit: number) {
  const options = new Map<string, { label: string; city: string }>();
  try {
    if (!process.env.DATABASE_URL) return { homes: [], options, selected: "" };
    const rows = await getDb().select({
      id: listings.id, city: listings.city, address: listings.address,
    }).from(listings).innerJoin(listingPhotos, and(
      eq(listingPhotos.listingId, listings.id), eq(listingPhotos.sortOrder, 0),
    )).innerJoin(users, eq(listings.hostId, users.id)).where(liveOfferFilter())
      .orderBy(desc(listings.createdAt), desc(listings.id));

    const locations = rows.map(({ id, city, address }) => {
      const area = areaOf(address, city);
      const cityKey = `city:${city}`;
      const areaKey = `area:${area}`;
      options.set(cityKey, { label: city, city });
      if (area !== city) options.set(areaKey, { label: area, city });
      return { id, cityKey, areaKey };
    });
    const selected = location && options.has(location) ? location : "";
    const ids = locations.filter((row) => !selected || row.cityKey === selected || row.areaKey === selected)
      .slice(0, limit).map((row) => row.id);
    return { homes: await recentHomes(limit, ids), options, selected };
  } catch {
    return { homes: [], options, selected: "" };
  }
}
