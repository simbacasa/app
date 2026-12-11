import { readFixedStayPrice } from "./pricing";
import { listingPhotoGroups } from "./listing-photo-groups";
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
  summary?: string | null;
  maxGuests?: number;
  area: string;
  coverPhotoKey: string;
  photoKeys?: string[];
  fixedStayPrice?: typeof listings.$inferSelect.fixedStayPrice;
  pricePerNightCents: number;
  priceMonthCents: number | null;
  currency: string;
  roomType: "whole_flat" | "shared";
  createdAt: number;
}

export async function recentHomes(limit = 6, ids?: number[], includeGallery = false): Promise<ShowcaseHome[]> {
  try {
    if (!process.env.DATABASE_URL || ids?.length === 0) return [];
    const db = getDb();
    const rows = await db
      .select({
        id: listings.id, title: listings.title, summary: listings.summary, maxGuests: listings.maxGuests, address: listings.address, neighbourhood: listings.neighbourhood, city: listings.city,
        fixedStayCents: listings.fixedStayCents, fixedStayStartDay: listings.fixedStayStartDay, fixedStayEndDay: listings.fixedStayEndDay, pricePerNightCents: listings.pricePerNightCents, priceMonthCents: listings.priceMonthCents,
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
      .where(and(inArray(listingPhotos.listingId, rows.map((r) => r.id)), includeGallery ? undefined : eq(listingPhotos.sortOrder, 0)))
      .orderBy(listingPhotos.listingId, listingPhotos.sortOrder, listingPhotos.id);
    const galleries = listingPhotoGroups(photos);

    return rows
      .filter((r) => galleries.has(r.id))
      .slice(0, limit)
      .map((r) => ({
        id: r.id, title: r.title, summary: r.summary, maxGuests: r.maxGuests, area: areaOf(r.address, r.city, r.neighbourhood),
        coverPhotoKey: galleries.get(r.id)![0], photoKeys: galleries.get(r.id), pricePerNightCents: r.pricePerNightCents,
        fixedStayPrice: readFixedStayPrice(r), priceMonthCents: r.priceMonthCents, currency: r.currency, roomType: r.roomType,
        createdAt: Number(r.createdAt),
      }));
  } catch {
    return [];
  }
}


function noticeboardSelection(
  value: string | undefined,
  options: Map<string, { label: string; city: string }>,
): string {
  if (value === "all") return "";
  const city = value?.startsWith("city:") ? value.slice(5).trim() : options.get(value ?? "")?.city;
  const selected = city && city.length <= 80 ? city : "Berlin";
  const key = `city:${selected}`;
  options.set(key, { label: selected, city: selected });
  return key;
}

export async function getNoticeboard(location: string | undefined, includeGallery = false, country?: string) {
  const options = new Map([["city:Berlin", { label: "Berlin", city: "Berlin" }]]);
  try {
    if (!process.env.DATABASE_URL) return { homes: [], options, selected: noticeboardSelection(location, options) };
    const rows = await getDb().select({
      id: listings.id, city: listings.city, country: listings.country, address: listings.address, neighbourhood: listings.neighbourhood,
    }).from(listings).innerJoin(listingPhotos, and(
      eq(listingPhotos.listingId, listings.id), eq(listingPhotos.sortOrder, 0),
    )).innerJoin(users, eq(listings.hostId, users.id)).where(liveOfferFilter())
      .orderBy(desc(listings.createdAt), desc(listings.id));

    const locations = rows.map(({ id, city, country, address, neighbourhood }) => {
      const area = areaOf(address, city, neighbourhood);
      const cityKey = `city:${city}`;
      const areaKey = `area:${area}`;
      options.set(cityKey, { label: city, city });
      if (area !== city) options.set(areaKey, { label: area, city });
      return { id, cityKey, country };
    });
    const selected = noticeboardSelection(location, options);
    const ids = locations.filter((row) => !selected || (row.cityKey.toLowerCase() === selected.toLowerCase() && (!country || row.country === country)))
      .map((row) => row.id);
    return { homes: await recentHomes(ids.length, ids, includeGallery), options, selected };
  } catch {
    return { homes: [], options, selected: noticeboardSelection(location, options) };
  }
}
