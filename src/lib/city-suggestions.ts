import { words, type PlaceSuggestion } from "./geo";

/**
 * popular-cities.json holds well-known cities exactly as /api/places returned them on 28 and 30 Dec 2026,
 * most likely first, so they show up without waiting for a lookup. Aliases are other spellings.
 * popular-regions.json holds the islands and regions Explore offers as well.
 */
export type PopularCity = PlaceSuggestion & { aliases?: string[] };

/** The popular cities that fit what was typed, without their other spellings: those aren't part of a picked place. */
export const popularMatches = (cities: readonly PopularCity[], query: string): PlaceSuggestion[] =>
  startingWith(cities, query).slice(0, 5).map(({ aliases: _, ...city }) => city);

/** The cities whose name starts with what was typed, full names first. */
export function startingWith<City extends PopularCity>(cities: readonly City[], query: string): City[] {
  const typed = words(query);
  if (typed.length < 2) return [];
  const names = (city: City) => [city.name, ...city.aliases ?? []].map(words);
  return cities
    .filter(city => words(city.label).startsWith(typed) || names(city).some(name => name.startsWith(typed)))
    .sort((a, b) => Number(names(b).includes(typed)) - Number(names(a).includes(typed)));
}

/** Adds looked-up places below the ones already on screen, so nothing moves under a finger. */
export function addPlaces(shown: readonly PlaceSuggestion[], found: readonly PlaceSuggestion[]): PlaceSuggestion[] {
  return [...shown, ...found.filter(place => !shown.some(other =>
    words(other.name) === words(place.name) && other.country === place.country
    && Math.hypot(other.lat - place.lat, other.lng - place.lng) < .2))];
}

export async function loadPopularPlaces(withRegions = false): Promise<PopularCity[]> {
  const [cities, regions] = await Promise.all([
    import("./popular-cities.json"),
    withRegions ? import("./popular-regions.json") : null,
  ]);
  return [...cities.default, ...(regions?.default ?? []) as PopularCity[]];
}
