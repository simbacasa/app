import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { listingCities } from "@/db/schema";
import { DEFAULT_CENTER, geocodePublicLocation, suggestPlaces } from "./geo";
import type { FullListing } from "./listings";

type Location = Pick<FullListing, "cityId" | "city" | "country" | "neighbourhood">;

export async function offerPublicArea(listing: Location) {
  const candidates = await getDb().select({ lat: listingCities.lat, lng: listingCities.lng, providerId: listingCities.providerId }).from(listingCities)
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
  // Resolve only the public district name. The listing's saved coordinates can
  // be a legacy street geocode and must never be used to frame this map.
  if (listing.cityId && candidates.length === 1 && listing.neighbourhood) {
    const area = await geocodePublicLocation({
      city: listing.city, country: listing.country, providerId: candidates[0].providerId,
      neighbourhood: listing.neighbourhood,
    }).catch(() => null);
    if (area?.ok) {
      const { lat, lng, publicLocation } = area.result;
      if (publicLocation && (lat !== publicLocation.cityLat || lng !== publicLocation.cityLng)) {
        return { lat, lng, neighbourhood: true };
      }
    }
  }
  return { lat: city.lat, lng: city.lng, neighbourhood: false };
}
