import { getSql } from "@/db";
import { noticeGlobeCities, type GlobeCity } from "./noticeglobe";
import { berlinDistrict, configuredDestinations, noticeGlobeHubFor, noticeGlobeHubs, destinationKey } from "./noticeglobe-destination-rules";
import { featuredDestinations } from "./noticeglobe-featured";
import { popularRegion } from "./regions";
import type { PlaceSuggestion } from "./geo";

export type DestinationLocation = PlaceSuggestion & { names: string[] };
export type GlobeDestination = GlobeCity & { featured?: boolean; kind?: "city" | "region"; locations: DestinationLocation[] };

export async function noticeGlobeDestinationOverrides() {
  const rows = await getSql()<{ location_key: string; destination_key: string }[]>`
    select location_key, destination_key from noticeglobe_destination_assignments
  `.catch(error => {
    if (error.code === "42P01") return [];
    throw error;
  });
  return new Map(rows.map(row => [row.location_key, row.destination_key]));
}

export function groupNoticeGlobeDestinations(cities: readonly GlobeCity[], overrides: ReadonlyMap<string, string>): GlobeDestination[] {
  const groups = new Map<string, GlobeDestination>();
  for (const city of cities) {
    const parent = noticeGlobeHubFor(city, overrides, city.canonicalCentre);
    if (!parent) continue;
    const key = destinationKey(parent);
    const group = groups.get(key) ?? {
      ...parent, homes: 0, searches: 0, latestHomeAt: null, latestSearchAt: null, locations: [],
    };
    group.homes += city.homes;
    group.searches += city.searches;
    for (const field of ["latestHomeAt", "latestSearchAt"] as const) {
      const date = city[field];
      if (date !== null && (group[field] === null || date > group[field])) group[field] = date;
    }
    const scope = key === "DE:berlin" && berlinDistrict(city, city.canonicalCentre) ? parent : city;
    const existing = group.locations.find(location => destinationKey(location) === destinationKey(scope));
    if (existing) existing.names.push(city.name);
    else group.locations.push({
      name: scope.name, label: scope.label, country: scope.country, lat: scope.lat, lng: scope.lng,
      bbox: scope.bbox, names: [city.name],
    });
    groups.set(key, group);
  }
  for (const group of groups.values()) group.locations.sort((a, b) => a.name.localeCompare(b.name));
  return [...groups.values()];
}

export async function noticeGlobeDestinations() {
  const cities = await noticeGlobeCities();
  return groupNoticeGlobeDestinations(cities, await noticeGlobeDestinationOverrides());
}

/** The place picked in Explore, with the posted places inside it. */
export async function exploreDestination(name: string, country: string): Promise<GlobeDestination | undefined> {
  const region = popularRegion(name, country);
  if (!region) return (await noticeGlobeDestinations()).find(place => destinationKey(place) === destinationKey({ name, country }));
  const { contains, ...place } = region;
  // Rounded positions of older homes can't say which side of a border they're on.
  const inside = (await noticeGlobeCities()).filter(city => city.canonicalCentre && contains(city));
  return {
    ...place, kind: "region", homes: 0, searches: 0, latestHomeAt: null, latestSearchAt: null,
    locations: inside.map(({ name, label, country, lat, lng, bbox }) => ({ name, label, country, lat, lng, bbox, names: [name] }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

export function featuredGlobeDestinations(groups: GlobeDestination[], restricted: boolean) {
  const grouped = new Map(groups.map(destination => [destinationKey(destination), destination]));
  const pinned = new Set([
    ...featuredDestinations.map(([name, country]) => destinationKey({ name, country })),
    ...configuredDestinations.map(destinationKey),
  ]);
  return noticeGlobeHubs.map(place => {
    const group = restricted ? undefined : grouped.get(destinationKey(place));
    return {
      ...place, homes: 0, searches: 0, latestHomeAt: null, latestSearchAt: null, locations: [],
      ...group, featured: restricted || pinned.has(destinationKey(place)),
    };
  });
}
