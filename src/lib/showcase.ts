import { readFixedStayPrice } from "./pricing";
import { listingPhotoGroups } from "./listing-photo-groups";
/**
 * Real homes for brand moments (homepage, Brand Lab): the newest published
 * listings that have a photo. Read-only, public basics only (cover photo,
 * title, area, price, when it was shared): the same things anyone can see
 * on a search result without signing in.
 *
 * Brand pages fall back to placeholders without a database. Discovery can
 * request a strict read so it can distinguish a failed query from an empty city.
 */
import { liveOfferFilter } from "./post-discovery";
import { and, asc, desc, eq, gt, gte, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { availabilityBlocks, flexibleDays, listings, listingPhotos, users } from "@/db/schema";
import { todayInBerlin } from "./dates";
import type { Block } from "./matching";
import { areaOf } from "./visibility";

import type { CoverFraming } from "./property-details";

export interface ShowcaseHome {
  city?: string;
  country?: string;
  id: number;
  title: string;
  summary?: string | null;
  maxGuests?: number | null;
  flatmateCount?: number | null;
  area: string;
  coverPhotoKey: string | null;
  photoKeys?: string[];
  coverFraming?: CoverFraming | null;
  fixedStayPrice?: typeof listings.$inferSelect.fixedStayPrice;
  pricePerNightCents: number;
  priceNightCents: number | null;
  priceWeekCents: number | null;
  blocks: Block[];
  openEndedStartDay?: number | null;
  minNights?: number | null;
  tentativeDays: number[];
  priceMonthCents: number | null;
  mandatoryCosts?: typeof listings.$inferSelect.mandatoryCosts;
  utilityStatus?: typeof listings.$inferSelect.utilityStatus;
  utilitiesIncluded?: typeof listings.$inferSelect.utilitiesIncluded;
  oneTimeMandatoryCostCents?: number | null;
  recurringMandatoryCost?: typeof listings.$inferSelect.recurringMandatoryCost;
  currency: string;
  roomType: "whole_flat" | "shared";
  createdAt: number;
}

export async function overviewAvailability(ids: number[]) {
  const blocks = new Map<number, Block[]>();
  const tentative = new Map<number, number[]>();
  if (!ids.length) return { blocks, tentative };
  const db = getDb();
  const today = todayInBerlin();
  const [periods, days] = await Promise.all([
    db.select().from(availabilityBlocks)
      .where(and(inArray(availabilityBlocks.listingId, ids), gt(availabilityBlocks.endDay, today)))
      .orderBy(asc(availabilityBlocks.startDay)),
    db.select().from(flexibleDays).where(and(inArray(flexibleDays.listingId, ids), gte(flexibleDays.day, today))),
  ]);
  for (const { listingId, startDay, endDay } of periods) {
    const list = blocks.get(listingId) ?? [];
    list.push({ startDay, endDay });
    blocks.set(listingId, list);
  }
  for (const { listingId, day } of days) {
    const list = tentative.get(listingId) ?? [];
    list.push(day);
    tentative.set(listingId, list);
  }
  return { blocks, tentative };
}

export async function recentHomes(limit = 6, ids?: number[], includeGallery = false, city?: { name: string; country: string; names?: readonly string[]; requireAvailableData?: boolean }): Promise<ShowcaseHome[]> {
  try {
    if (!process.env.DATABASE_URL || ids?.length === 0) return [];
    const db = getDb();
    const rows = await db
      .select({
        id: listings.id, title: listings.title, summary: listings.summary, maxGuests: listings.maxGuests, address: listings.address, neighbourhood: listings.neighbourhood, city: listings.city, country: listings.country,
        openEndedStartDay: listings.openEndedStartDay, minNights: listings.minNights, fixedStayCents: listings.fixedStayCents, fixedStayStartDay: listings.fixedStayStartDay, fixedStayEndDay: listings.fixedStayEndDay, pricePerNightCents: listings.pricePerNightCents, priceNightCents: listings.priceNightCents, priceWeekCents: listings.priceWeekCents, priceMonthCents: listings.priceMonthCents, mandatoryCosts: listings.mandatoryCosts, utilityStatus: listings.utilityStatus, utilitiesIncluded: listings.utilitiesIncluded, recurringMandatoryCost: listings.recurringMandatoryCost, oneTimeMandatoryCostCents: listings.oneTimeMandatoryCostCents,
        coverFraming: sql<CoverFraming | null>`${listings.propertyDetails}->'coverFraming'`, currency: listings.currency, roomType: listings.roomType, createdAt: listings.createdAt,
      })
      .from(listings).innerJoin(users, eq(listings.hostId, users.id))
      .where(and(liveOfferFilter(), ids ? inArray(listings.id, ids) : undefined, city ? and(
        inArray(sql`lower(${listings.city})`, (city.names ?? [city.name]).map(name => name.toLowerCase())), eq(listings.country, city.country),
      ) : undefined))
      .orderBy(desc(listings.createdAt), desc(listings.id))
      .limit(limit * 3);
    if (rows.length === 0) return [];

    const photos = await db
      .select({ listingId: listingPhotos.listingId, key: listingPhotos.r2Key, sort: listingPhotos.sortOrder })
      .from(listingPhotos)
      .where(and(inArray(listingPhotos.listingId, rows.map((r) => r.id)), includeGallery ? undefined : eq(listingPhotos.sortOrder, 0)))
      .orderBy(listingPhotos.listingId, listingPhotos.sortOrder, listingPhotos.id);
    const galleries = listingPhotoGroups(photos);

    const visible = rows.slice(0, limit);
    const { blocks, tentative } = await overviewAvailability(visible.map(({ id }) => id));
    return visible.map((r) => ({
        id: r.id, city: r.city, country: r.country, title: r.title, summary: r.summary, maxGuests: r.maxGuests, area: areaOf(r.address, r.city, r.neighbourhood),
        coverPhotoKey: galleries.get(r.id)?.[0] ?? null, coverFraming: r.coverFraming, photoKeys: galleries.get(r.id), pricePerNightCents: r.pricePerNightCents,
        fixedStayPrice: readFixedStayPrice(r), priceNightCents: r.priceNightCents, priceWeekCents: r.priceWeekCents,
        blocks: blocks.get(r.id) ?? [], openEndedStartDay: r.openEndedStartDay, minNights: r.minNights, tentativeDays: tentative.get(r.id) ?? [], priceMonthCents: r.priceMonthCents, mandatoryCosts: r.mandatoryCosts, utilityStatus: r.utilityStatus, utilitiesIncluded: r.utilitiesIncluded, recurringMandatoryCost: r.recurringMandatoryCost, oneTimeMandatoryCostCents: r.oneTimeMandatoryCostCents, currency: r.currency, roomType: r.roomType,
        createdAt: Number(r.createdAt),
      }));
  } catch (error) {
    if (city?.requireAvailableData) throw error;
    return [];
  }
}

/** The photo of the newest home in every city, the one its card shows first. */
export async function newestCovers() {
  const rows = await getDb()
    .selectDistinctOn([sql`lower(${listings.city})`, listings.country], {
      city: listings.city, country: listings.country, createdAt: listings.createdAt, id: listings.id,
      photo: sql<string | null>`(select ${listingPhotos.r2Key} from ${listingPhotos} where ${listingPhotos.listingId} = ${listings.id}
        order by ${listingPhotos.sortOrder}, ${listingPhotos.id} limit 1)`,
    })
    .from(listings).innerJoin(users, eq(listings.hostId, users.id))
    .where(liveOfferFilter())
    .orderBy(sql`lower(${listings.city})`, listings.country, desc(listings.createdAt), desc(listings.id));
  rows.sort((a, b) => Number(b.createdAt) - Number(a.createdAt) || b.id - a.id);
  return ({ country, locations }: { country: string; locations: readonly { names: readonly string[] }[] }) => {
    const names = new Set(locations.flatMap(place => place.names.map(name => name.toLowerCase())));
    return rows.find(row => row.country === country && names.has(row.city.toLowerCase()))?.photo ?? undefined;
  };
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
