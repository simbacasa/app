import { findArea } from "./areas";
import { countryName } from "./explore-locations";
import { looksLikeAddress } from "./property-address";
import { withinRadius } from "./search-distance";
import { sameArea, type StreetArea } from "./street-suggestions";
/** City lookup via Geoapify, which works from OpenStreetMap. */
/** Where the map opens when there's nothing else to show: most of the board is Berlin. */
export const DEFAULT_CENTER = { lat: 52.52, lng: 13.405 } as const;

export interface Bbox { south: number; west: number; north: number; east: number }

export interface GeocodeResult {
  lat: number;
  lng: number;
  displayName: string;
  publicLocation?: { cityProviderId?: string; neighbourhood: string | null; cityLat: number; cityLng: number };
  city: string;
  /** ISO 3166-1 alpha-2, e.g. "DE". */
  country: string;
  /** lat and lng are the middle of the circle around the host's street, not of a neighbourhood or city. */
  aroundStreet?: boolean;
}

/** A city to search in. */
export interface PlaceSuggestion {
  /** "Lisbon", what's stored and shown. */
  name: string;
  /** "Lisbon, Portugal", to tell apart places with the same name. */
  label: string;
  country: string;
  lat: number;
  lng: number;
  bbox: Bbox;
  providerId?: string;
  /** An island or holiday region: picking it means everywhere inside. */
  region?: true;
}

export type LookupFailure =
  | { ok: false; reason: "http"; status: number }
  | { ok: false; reason: "missing_key" | "timeout" | "network" | "invalid_response" };

/** One Geoapify request. The address holds the key, so it's never logged or returned. */
export async function geoapify<Body>(path: string, params: Record<string, string>, requestSignal?: AbortSignal):
  Promise<{ ok: true; body: Body | null } | LookupFailure> {
  const apiKey = process.env.GEOAPIFY_API_KEY;
  if (!apiKey) return { ok: false, reason: "missing_key" };
  const url = new URL(path, "https://api.geoapify.com");
  // English names where OpenStreetMap has them: "Lisbon", not "Lisboa".
  url.search = String(new URLSearchParams({ ...params, lang: "en", apiKey }));

  const timeout = AbortSignal.timeout(8000);
  const signal = requestSignal ? AbortSignal.any([requestSignal, timeout]) : timeout;
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", signal });
  } catch {
    return { ok: false, reason: timeout.aborted ? "timeout" : "network" };
  }
  if (!response.ok) return { ok: false, reason: "http", status: response.status };
  try {
    return { ok: true, body: await response.json() as Body | null };
  } catch {
    return { ok: false, reason: timeout.aborted ? "timeout" : "invalid_response" };
  }
}

/** A box around a point, for places OpenStreetMap gives no outline for. */
export function boxAround(lat: number, lng: number, km = 15): Bbox {
  const dLat = km / 111;
  const dLng = km / (111 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  return { south: lat - dLat, north: lat + dLat, west: lng - dLng, east: lng + dLng };
}

/** The parts of a Geoapify search result we use. */
interface FoundPlace {
  name?: string;
  other_names?: Record<string, string>;
  state?: string;
  county?: string;
  country_code?: string;
  lat: number;
  lon: number;
  result_type?: string;
  category?: string;
  rank?: { importance?: number };
  place_id?: string;
  bbox?: { lat1: number; lon1: number; lat2: number; lon2: number };
}

/** The parts of Geoapify's details about one place we use. */
interface PlaceDetails {
  feature_type?: string;
  name?: string;
  name_international?: { en?: string };
  country_code?: string;
  lat: number;
  lon: number;
  categories?: string[];
  datasource?: { raw?: { osm_type?: string; osm_id?: number } };
}

/** Towns, regions and islands, as opposed to streets, buildings and businesses. */
const isPlace = (category: string) => /^(administrative|populated_place)(\.|$)/.test(category);

/** "San José, Costa Rica" and "san jose costa rica" are the same search. */
export const words = (text: string) =>
  (text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).join(" ");

/** How well a place fits what was typed. A match always beats a non-match, then the better known place wins. */
function fit(place: FoundPlace, typed: string) {
  const other = place.other_names ?? {};
  const country = countryName(place.country_code!);
  const is = (name: string) => words(name) === typed || words(`${name} ${country}`) === typed;
  // Its English and local names count from the first letters on, other languages only in full:
  // "Goa" is not the start of "Goateboarch", Frisian for Gothenburg.
  const own = [place.name!, other["_place_name:en"], other["name:en"], other.name].filter(Boolean);
  const matches = own.some(name => words(`${name} ${country}`).startsWith(typed))
    || Object.entries(other).some(([key, name]) => key.startsWith("name:") && is(name));
  return { matches, score: Number(matches) + (place.rank?.importance ?? 0) + (own.some(is) ? .2 : 0) };
}

/**
 * City suggestions for the search and request forms. Asks two searches at once:
 * one knows half-typed names, the other the places it misses (San José, Goa, Bali).
 */
export async function lookupPlaceSuggestions(query: string, limit = 6, destinationSearch = false, requestSignal?: AbortSignal):
  Promise<{ ok: true; places: PlaceSuggestion[] } | LookupFailure> {
  if (query.trim().length < 2 || looksLikeAddress(query)) return { ok: true, places: [] };
  const params = { text: query, type: destinationSearch ? "locality" : "city", limit: "20", format: "json" };
  const lookups = await Promise.all(["autocomplete", "search"].map(kind =>
    geoapify<{ results?: (FoundPlace | null)[] }>(`/v1/geocode/${kind}`, params, requestSignal)));

  const typed = words(query);
  const found: { place: FoundPlace; score: number }[] = [];
  for (const [index, lookup] of lookups.entries()) {
    if (!lookup.ok) return lookup;
    const results = lookup.body?.results;
    if (!Array.isArray(results) || results.some(place => !place)) return { ok: false, reason: "invalid_response" };
    for (const place of results as FoundPlace[]) {
      if (!place.name || !place.country_code || !Number.isFinite(place.lat) || !Number.isFinite(place.lon)
        || !(place.result_type === "city" || (destinationSearch && isPlace(place.category ?? "")))) continue;
      const { matches, score } = fit(place, typed);
      // The full-name search guesses when it finds nothing: "Bali" also gives Paris.
      if (matches || index === 0) found.push({ place, score });
    }
  }

  const candidates = found.sort((a, b) => b.score - a.score).map(({ place }) => ({
    place, name: place.other_names?.["_place_name:en"] ?? place.name!,
    country: place.country_code!.toUpperCase(), region: place.state ?? place.county,
  }));
  const out = new Map<string, PlaceSuggestion>();
  for (const { place, name, country, region } of candidates) {
    const ambiguous = region && candidates.some(other =>
      other.name === name && other.country === country && other.region && other.region !== region);
    const label = [...new Set([name, ambiguous ? region : null, countryName(country)])].filter(Boolean).join(", ");
    if (out.has(label)) continue;
    const { lat, lon: lng, bbox: box } = place;
    const bbox = box ? { south: box.lat1, west: box.lon1, north: box.lat2, east: box.lon2 } : boxAround(lat, lng);
    out.set(label, { name, label, country, lat, lng, bbox, providerId: place.place_id });
  }
  return { ok: true, places: [...out.values()].slice(0, limit) };
}

export async function suggestPlaces(query: string, limit = 6, destinationSearch = false): Promise<PlaceSuggestion[]> {
  const lookup = await lookupPlaceSuggestions(query, limit, destinationSearch);
  return lookup.ok ? lookup.places : [];
}

export type GeocodeOutcome =
  | { ok: true; result: GeocodeResult }
  | { ok: false; reason: "not_found" | "unavailable"; message: string };

/** Resolve only a confirmed city and an optional known neighbourhood. */
type StoredOfferLocation = Pick<GeocodeResult, "city" | "country" | "lat" | "lng"> & {
  neighbourhood: string | null;
  cityProviderId?: string | null;
  aroundStreet?: boolean;
};

const storedStreetArea = (stored: StoredOfferLocation) => stored.aroundStreet ? { lat: stored.lat, lng: stored.lng } : null;

export function retainOfferLocation(
  input: Parameters<typeof geocodePublicLocation>[0], stored: StoredOfferLocation,
) {
  const name = (value: string | null) => value?.trim().toLowerCase() || null;
  if (!name(stored.city) || !/^[A-Z]{2}$/.test(stored.country)
    || !Number.isFinite(stored.lat) || Math.abs(stored.lat) > 90
    || !Number.isFinite(stored.lng) || Math.abs(stored.lng) > 180
    || name(input.city) !== name(stored.city) || input.country !== stored.country
    || name(input.neighbourhood) !== name(stored.neighbourhood)
    || (input.providerId && input.providerId !== stored.cityProviderId)
    || (input.streetArea !== undefined && !sameArea(input.streetArea, storedStreetArea(stored)))) return null;

  return {
    city: stored.city, country: stored.country, lat: stored.lat, lng: stored.lng,
    publicLocation: { neighbourhood: stored.neighbourhood, cityLat: stored.lat, cityLng: stored.lng },
    aroundStreet: stored.aroundStreet,
    reuseStored: true as const,
  };
}

export async function geocodeOfferEditLocation(
  input: Parameters<typeof geocodePublicLocation>[0], stored: StoredOfferLocation,
) {
  const retained = retainOfferLocation(input, stored);
  return retained ? { ok: true as const, result: retained } : geocodePublicLocation({
    // Without word from the form, the circle stays as long as the home is in the same city.
    ...input, streetArea: input.streetArea === undefined && words(input.city) === words(stored.city) && input.country === stored.country
      ? storedStreetArea(stored) : input.streetArea,
  }, stored);
}

const unavailable = {
  ok: false, reason: "unavailable", message: "City lookup is temporarily unavailable. Please try again.",
} as const;
const notFound = { ok: false, reason: "not_found", message: "Choose a city from the suggestions." } as const;

/** The ID a suggestion came with, or for a home whose city wasn't picked again, the one of that city. */
async function cityPlaceId(input: { city: string; country: string; providerId?: string }, stored?: StoredOfferLocation) {
  if (input.providerId && !input.providerId.startsWith("osm:")) return { ok: true as const, id: input.providerId };
  const lookup = await lookupPlaceSuggestions(`${input.city}, ${countryName(input.country)}`, 20);
  if (!lookup.ok) return unavailable;
  const same = lookup.places.filter(place => words(place.name) === words(input.city) && place.country === input.country);
  // France has more than one Paris: keep the one the home is in.
  if (stored && words(stored.city) === words(input.city) && stored.country === input.country) {
    const distance = (place: PlaceSuggestion) => Math.hypot(place.lat - stored.lat, place.lng - stored.lng);
    same.sort((a, b) => distance(a) - distance(b)).splice(1);
  }
  return same.length === 1 && same[0].providerId ? { ok: true as const, id: same[0].providerId } : notFound;
}

export async function geocodePublicLocation(input: {
  city: string; country: string; providerId?: string; neighbourhood: string | null; streetArea?: StreetArea | null;
}, stored?: StoredOfferLocation): Promise<GeocodeOutcome> {
  const place = await cityPlaceId(input, stored);
  if (!place.ok) return place;
  const lookup = await geoapify<{ features?: { properties?: PlaceDetails }[] }>(
    "/v2/place-details", { id: place.id, features: "details" });
  if (!lookup.ok) return lookup.reason === "http" && [400, 404].includes(lookup.status) ? notFound : unavailable;
  const details = lookup.body?.features?.find(({ properties }) => properties?.feature_type === "details")?.properties;
  const name = details?.name_international?.en ?? details?.name;
  if (!details || !name || details.country_code?.toUpperCase() !== input.country || !details.categories?.some(isPlace)
    || !Number.isFinite(details.lat) || !Number.isFinite(details.lon)) return notFound;

  const { osm_type, osm_id } = details.datasource?.raw ?? {};
  const city = {
    name, country: input.country, lat: details.lat, lng: details.lon,
    providerId: osm_type && osm_id ? `osm:${osm_type.toUpperCase()}:${osm_id}` : place.id,
  };
  const area = findArea(city.name, city.country, input.neighbourhood);
  const { streetArea } = input;
  if (streetArea && !withinRadius(city, streetArea, 60_000)) {
    return { ok: false, reason: "not_found", message: "That street isn’t in this city. Choose your street again." };
  }
  const { lat, lng } = streetArea ?? area ?? city;
  return { ok: true, result: {
    city: city.name, country: city.country, lat, lng, aroundStreet: Boolean(streetArea),
    displayName: area ? `${area.name}, ${city.name}` : city.name,
    publicLocation: { cityProviderId: city.providerId, neighbourhood: area?.name ?? null, cityLat: city.lat, cityLng: city.lng },
  } };
}
