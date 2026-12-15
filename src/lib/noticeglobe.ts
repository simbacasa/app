import { and, avg, countDistinct, eq, max } from "drizzle-orm";
import { getDb } from "@/db";
import { housingRequests, listingCities, listingPhotos, listings, users } from "@/db/schema";
import { liveOfferFilter, liveSearchFilter } from "./post-discovery";
import type { PlaceSuggestion } from "./geo";

export type GlobeCity = PlaceSuggestion & { homes: number; searches: number; latestHomeAt: number | null; latestSearchAt: number | null };
export type GlobeFilter = "all" | "home" | "search";
export const globeCityKey = ({ name, country }: Pick<PlaceSuggestion, "name" | "country">) =>
  `${country}:${name.toLowerCase()}`;

// A public city centre for older Berlin records created before canonical locations.
const berlin = { name: "Berlin", country: "DE", lat: 52.52, lng: 13.405 };

// Older homes store the home's own point, so their fallback centre is coarsened
// to half a degree: enough for a pin on the globe, never a street.
const coarse = (value: number) => Math.round(value * 2) / 2;

export async function noticeGlobeCities(): Promise<GlobeCity[]> {
  const db = getDb();
  const [offers, searches, canonical] = await Promise.all([
    db.select({ name: listings.city, country: listings.country, total: countDistinct(listings.id), latest: max(listings.createdAt),
      lat: avg(listings.lat), lng: avg(listings.lng) })
      .from(listings).innerJoin(users, eq(listings.hostId, users.id))
      .innerJoin(listingPhotos, and(eq(listingPhotos.listingId, listings.id), eq(listingPhotos.sortOrder, 0)))
      .where(liveOfferFilter()).groupBy(listings.city, listings.country),
    db.select({ name: housingRequests.city, country: housingRequests.country, total: countDistinct(housingRequests.id), latest: max(housingRequests.createdAt),
      lat: avg(housingRequests.cityLat), lng: avg(housingRequests.cityLng) })
      .from(housingRequests).innerJoin(users, eq(housingRequests.seekerId, users.id))
      .where(liveSearchFilter()).groupBy(housingRequests.city, housingRequests.country),
    db.select({ name: listingCities.name, country: listingCities.country, lat: listingCities.lat, lng: listingCities.lng })
      .from(listingCities).orderBy(listingCities.id),
  ]);
  const centres = new Map<string, { name: string; country: string; lat: number; lng: number }>(
    [...canonical.reverse(), berlin].map(place => [globeCityKey(place), place]));
  // Cities from before the canonical list: searches carry a public city centre,
  // homes only their own point, so prefer the search centre and coarsen the rest.
  for (const [rows, exact] of [[searches, true], [offers, false]] as const) {
    for (const row of rows) {
      const key = globeCityKey(row);
      const lat = Number(row.lat), lng = Number(row.lng);
      if (centres.has(key) || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      centres.set(key, { name: row.name, country: row.country, lat: exact ? lat : coarse(lat), lng: exact ? lng : coarse(lng) });
    }
  }
  const activity = new Map<string, GlobeCity>();
  for (const [kind, counts] of [["homes", offers], ["searches", searches]] as const) {
    for (const row of counts) {
      const key = globeCityKey(row);
      const centre = centres.get(key);
      if (!centre) continue;
      const place = activity.get(key) ?? {
        ...centre, label: `${centre.name}, ${centre.country}`, homes: 0, searches: 0, latestHomeAt: null, latestSearchAt: null,
        bbox: { west: centre.lng, east: centre.lng, south: centre.lat, north: centre.lat },
      };
      place[kind] += row.total;
      const dateField = kind === "homes" ? "latestHomeAt" : "latestSearchAt";
      if (row.latest !== null && (place[dateField] === null || row.latest > place[dateField])) place[dateField] = row.latest;
      activity.set(key, place);
    }
  }
  for (const centre of [berlin]) {
    const key = globeCityKey(centre);
    if (!activity.has(key)) activity.set(key, {
      ...centre, label: `${centre.name}, ${centre.country}`, homes: 0, searches: 0, latestHomeAt: null, latestSearchAt: null,
      bbox: { west: centre.lng, east: centre.lng, south: centre.lat, north: centre.lat },
    });
  }
  return [...activity.values()].sort((a, b) => b.homes + b.searches - a.homes - a.searches || a.label.localeCompare(b.label));
}
