import { noticeGlobeCityKey } from "./noticeglobe-featured";
import type { DestinationLocation } from "./noticeglobe-destinations";
import type { PlaceSuggestion } from "./geo";

type Destination = Pick<PlaceSuggestion, "name" | "country"> & { kind?: "city" | "region"; locations?: readonly DestinationLocation[] };

export function citySurroundings(place: Destination) {
  const key = noticeGlobeCityKey(place.name, place.country);
  return (place.kind === "city" || key === "DE:berlin")
    && Boolean(place.locations?.some(location => noticeGlobeCityKey(location.name, location.country) !== key));
}

export function destinationLocations(place: Destination, scope?: string) {
  const locations = place.locations ?? [];
  const key = noticeGlobeCityKey(place.name, place.country);
  if (scope === "city") return locations.filter(location => noticeGlobeCityKey(location.name, location.country) === key);
  if (scope === "surroundings") return locations.filter(location => noticeGlobeCityKey(location.name, location.country) !== key);
  if (scope) return locations.filter(location => noticeGlobeCityKey(location.name, location.country) === scope);
  return locations;
}

export function destinationScopeName(place: Destination, scope?: string, de = false) {
  if (!citySurroundings(place)) return place.name;
  if (scope === "city") return place.name;
  if (scope === "surroundings") return de ? `der Umgebung von ${place.name}` : `${place.name}’s surroundings`;
  return de ? `${place.name} und Umgebung` : `${place.name} & surroundings`;
}
