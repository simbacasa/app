import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { listingCities } from "@/db/schema";
import { findArea } from "./areas";
import { DEFAULT_CENTER, suggestPlaces } from "./geo";
import type { FullListing } from "./listings";
import { STREET_AREA_RADIUS_M } from "./street-suggestions";
import type { PublicMapArea } from "@/components/listings-map";

type Location = Pick<FullListing, "cityId" | "city" | "country" | "neighbourhood" | "lat" | "lng"> & { aroundStreet?: boolean };

export async function offerPublicArea(listing: Location): Promise<PublicMapArea | null> {
  // Already the middle of a circle around the street, which itself is never saved.
  if (listing.aroundStreet) return { lat: listing.lat, lng: listing.lng, neighbourhood: true, radiusM: STREET_AREA_RADIUS_M };
  const candidates = await getDb().select({ lat: listingCities.lat, lng: listingCities.lng }).from(listingCities)
    .where(listing.cityId ? eq(listingCities.id, listing.cityId) : and(
      eq(listingCities.country, listing.country), sql`lower(${listingCities.name}) = lower(${listing.city})`,
    )).limit(2);
  let city: { lat: number; lng: number } | null = candidates.length === 1 ? candidates[0]
    : listing.country === "DE" && listing.city.toLowerCase() === "berlin" ? DEFAULT_CENTER : null;
  if (!city) {
    const matches = (await suggestPlaces(listing.city, 12).catch(() => []))
      .filter(place => place.country === listing.country && place.name.toLowerCase() === listing.city.toLowerCase());
    if (matches.length !== 1) return null;
    city = matches[0];
  }
  // Use only the public district name. The listing's saved coordinates can
  // be a legacy street geocode and must never be used to frame this map.
  const area = listing.cityId && candidates.length === 1
    ? findArea(listing.city, listing.country, listing.neighbourhood) : null;
  const { lat, lng } = area ?? city;
  return { lat, lng, neighbourhood: Boolean(area) };
}
