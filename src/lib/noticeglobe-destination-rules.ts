import { areasFor } from "./areas";
import boundaries from "./noticeglobe-boundaries.json";
import { boxAround, type PlaceSuggestion } from "./geo";
import { noticeGlobeCityKey } from "./noticeglobe-featured";

type DestinationPoint = Pick<PlaceSuggestion, "name" | "country" | "lat" | "lng">;
type Ring = number[][];

const definitions = [
  { name: "Berlin", country: "DE", lat: 52.52, lng: 13.405, scene: "urban skyline", aliases: ["Berlin", "Potsdam", "Werder (Havel)", ...areasFor("Berlin", "DE")] },
  { name: "Bali", country: "ID", lat: -8.41, lng: 115.19, scene: "tropical island", aliases: ["Bali", "Ubud", "Canggu", "Uluwatu", "Sidemen"] },
  { name: "Ibiza", country: "ES", lat: 38.91, lng: 1.43, scene: "coastal island", aliases: ["Ibiza", "Eivissa", "Santa Eulalia", "Santa Eulària des Riu", "Santa Eulalia del Río"] },
  { name: "Uckermark", country: "DE", lat: 53.19, lng: 13.86, scene: "lakes, countryside and small villages", aliases: ["Uckermark"] },
  { name: "Tuscany", country: "IT", lat: 43.38, lng: 11.18, scene: "countryside and hill villages", aliases: ["Tuscany", "Toscana"] },
] as const;

export const configuredDestinations = definitions.map(({ name, country, lat, lng, scene }) => ({
  name, country, lat, lng, scene, label: name, bbox: boxAround(lat, lng),
}));

// Natural Earth 1:10m Admin 1 boundaries, public domain. Selected polygons
// rounded to four decimals. https://www.naturalearthdata.com/about/terms-of-use/
// Uckermark: © BKG (2026), dl-de/by-2-0, VG250 county geometry (coordinates rounded).
function insideRing(lng: number, lat: number, ring: Ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x, y] = ring[i];
    const [previousX, previousY] = ring[j];
    if ((y > lat) !== (previousY > lat) && lng < (previousX - x) * (lat - y) / (previousY - y) + x) inside = !inside;
  }
  return inside;
}

function insideBoundary(place: DestinationPoint, boundary: keyof typeof boundaries) {
  return boundaries[boundary].some(([exterior, ...holes]) =>
    insideRing(place.lng, place.lat, exterior) && !holes.some(hole => insideRing(place.lng, place.lat, hole)));
}

export const destinationKey = ({ name, country }: Pick<PlaceSuggestion, "name" | "country">) => noticeGlobeCityKey(name, country);

export function destinationFor<T extends DestinationPoint>(place: T, overrides: ReadonlyMap<string, string>, canonical = true) {
  const key = destinationKey(place);
  const override = overrides.get(key);
  if (override === key) return place;
  if (override) return configuredDestinations.find(destination => destinationKey(destination) === override) ?? place;
  const index = definitions.findIndex(({ name, country, aliases }) => {
    if (place.country !== country) return false;
    const alias = aliases.some(alias => noticeGlobeCityKey(alias, country) === key);
    if (!canonical) return alias;
    if (insideBoundary(place, name)) return true;
    return name === "Berlin" && alias
      && Math.hypot(place.lat - 52.52, (place.lng - 13.405) * .61) < .5;
  });
  return configuredDestinations[index] ?? place;
}

export function berlinDistrict(place: DestinationPoint, canonical = true) {
  if (place.country !== "DE") return false;
  return canonical ? insideBoundary(place, "Berlin") : areasFor("Berlin", "DE").some(name =>
    destinationKey({ name, country: "DE" }) === destinationKey(place));
}
