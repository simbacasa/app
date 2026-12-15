import { and, countDistinct, eq, max } from "drizzle-orm";
import { getDb } from "@/db";
import { housingRequests, listingCities, listingPhotos, listings, users } from "@/db/schema";
import { liveOfferFilter, liveSearchFilter, verifiedPostOwner } from "./post-discovery";
import type { PlaceSuggestion } from "./geo";

export type GlobeCity = PlaceSuggestion & { homes: number; searches: number; latestHomeAt: number | null; latestSearchAt: number | null };
export type GlobeFilter = "all" | "home" | "search";
export const globeCityKey = ({ name, country }: Pick<PlaceSuggestion, "name" | "country">) =>
  `${country}:${name.toLowerCase()}`;

// A public city centre for older Berlin records created before canonical locations.
const berlin = { name: "Berlin", country: "DE", lat: 52.52, lng: 13.405 };

export async function noticeGlobeCities(): Promise<GlobeCity[]> {
  const db = getDb();
  const [offers, searches, canonical] = await Promise.all([
    db.select({ name: listings.city, country: listings.country, total: countDistinct(listings.id), latest: max(listings.createdAt) })
      .from(listings).innerJoin(users, eq(listings.hostId, users.id))
      .innerJoin(listingPhotos, and(eq(listingPhotos.listingId, listings.id), eq(listingPhotos.sortOrder, 0)))
      .where(liveOfferFilter(undefined, verifiedPostOwner())).groupBy(listings.city, listings.country),
    db.select({ name: housingRequests.city, country: housingRequests.country, total: countDistinct(housingRequests.id), latest: max(housingRequests.createdAt) })
      .from(housingRequests).innerJoin(users, eq(housingRequests.seekerId, users.id))
      .where(liveSearchFilter(undefined, verifiedPostOwner())).groupBy(housingRequests.city, housingRequests.country),
    db.select({ name: listingCities.name, country: listingCities.country, lat: listingCities.lat, lng: listingCities.lng })
      .from(listingCities).orderBy(listingCities.id),
  ]);
  const helsinki = { name: "Helsinki", country: "FI", lat: 60.17, lng: 24.94 };
  const centres = new Map([helsinki, ...canonical.reverse(), berlin].map(place => [globeCityKey(place), place]));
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
  for (const centre of [berlin, helsinki]) {
    const key = globeCityKey(centre);
    if (!activity.has(key)) activity.set(key, {
      ...centre, label: `${centre.name}, ${centre.country}`, homes: 0, searches: 0, latestHomeAt: null, latestSearchAt: null,
      bbox: { west: centre.lng, east: centre.lng, south: centre.lat, north: centre.lat },
    });
  }
  return [...activity.values()].sort((a, b) => b.homes + b.searches - a.homes - a.searches || a.label.localeCompare(b.label));
}
