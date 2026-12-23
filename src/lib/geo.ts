import { areasFor } from "./areas";
import { looksLikeAddress } from "./property-address";
/** City and neighbourhood lookup via Photon and OpenStreetMap. */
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
}

const PHOTON = "https://photon.komoot.io/api/";
const USER_AGENT = "SimbaCasa/1.0 (+https://simbacasa.vercel.app)";

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string; street?: string; housenumber?: string;
    district?: string; locality?: string; city?: string; postcode?: string;
    state?: string; country?: string; countrycode?: string;
    osm_key?: string; osm_value?: string; osm_type?: string; osm_id?: number;
    /** [west, north, east, south] */
    extent?: [number, number, number, number];
  };
}

type PhotonFailure =
  | { ok: false; reason: "http"; status: number }
  | { ok: false; reason: "timeout" | "network" | "invalid_response" };

type PhotonResult = { ok: true; features: PhotonFeature[] } | PhotonFailure;

async function photon(params: Record<string, string | readonly string[]>, requestSignal?: AbortSignal): Promise<PhotonResult> {
  const url = new URL(PHOTON);
  // English names where OpenStreetMap has them: "Lisbon", not "Lisboa".
  url.searchParams.set("lang", "en");
  for (const [key, values] of Object.entries(params)) {
    for (const value of typeof values === "string" ? [values] : values) url.searchParams.append(key, value);
  }

  const timeout = AbortSignal.timeout(8000);
  const signal = requestSignal ? AbortSignal.any([requestSignal, timeout]) : timeout;
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT },
      cache: "no-store",
      signal,
    });
  } catch {
    return { ok: false, reason: timeout.aborted ? "timeout" : "network" };
  }
  if (!response.ok) return { ok: false, reason: "http", status: response.status };

  try {
    const body = await response.json() as { features?: PhotonFeature[] } | null;
    if (Array.isArray(body?.features) && body.features.every(feature =>
      Array.isArray(feature?.geometry?.coordinates) && feature.properties && typeof feature.properties === "object")) {
      return { ok: true, features: body.features };
    }
  } catch {
    if (timeout.aborted) return { ok: false, reason: "timeout" };
  }
  return { ok: false, reason: "invalid_response" };
}

/** A box around a point, for places OpenStreetMap gives no outline for. */
export function boxAround(lat: number, lng: number, km = 15): Bbox {
  const dLat = km / 111;
  const dLng = km / (111 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  return { south: lat - dLat, north: lat + dLat, west: lng - dLng, east: lng + dLng };
}

/** City suggestions for the search and request forms. */
export async function lookupPlaceSuggestions(query: string, limit = 6, destinationSearch = false, requestSignal?: AbortSignal):
  Promise<{ ok: true; places: PlaceSuggestion[] } | PhotonFailure> {
  if (query.trim().length < 2 || looksLikeAddress(query)) return { ok: true, places: [] };
  const lookup = await photon(destinationSearch
    ? { q: query, limit: String(limit * 3), osm_tag: ["place", "boundary:administrative"] }
    : { q: query, limit: String(limit), layer: "city" }, requestSignal);
  if (!lookup.ok) return lookup;
  const candidates = lookup.features.filter(({ geometry, properties }) =>
    Number.isFinite(geometry?.coordinates?.[0]) && Number.isFinite(geometry?.coordinates?.[1])
    && typeof properties.name === "string" && properties.name
    && typeof properties.countrycode === "string" && properties.countrycode && !properties.street && !properties.housenumber
    && (!destinationSearch || properties.osm_key === "place" || properties.osm_value === "administrative"));
  const out: PlaceSuggestion[] = [];
  const seen = new Set<string>();
  for (const { geometry, properties } of candidates) {
    const [lng, lat] = geometry.coordinates;
    const name = properties.name!;
    const country = properties.countrycode!.toUpperCase();
    const region = properties.state;
    const ambiguous = region && candidates.some(other =>
      other.properties.name === name && other.properties.countrycode?.toUpperCase() === country
      && other.properties.state && other.properties.state !== region);
    const label = [name, ambiguous ? region : null, properties.country ?? country].filter(Boolean).join(", ");
    if (seen.has(label)) continue;
    seen.add(label);
    const e = properties.extent;
    const bbox = e ? { west: e[0], north: e[1], east: e[2], south: e[3] } : boxAround(lat, lng);
    const { osm_type, osm_id } = properties;
    const providerId = osm_type && osm_id ? `osm:${osm_type}:${osm_id}` : undefined;
    out.push({ name, label, country, lat, lng, bbox, providerId });
  }
  const exact = query.trim().toLocaleLowerCase("en");
  return { ok: true, places: out.sort((a, b) => Number(b.name.toLocaleLowerCase("en") === exact) - Number(a.name.toLocaleLowerCase("en") === exact)).slice(0, limit) };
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
};

export function retainOfferLocation(
  input: Parameters<typeof geocodePublicLocation>[0], stored: StoredOfferLocation,
) {
  const name = (value: string | null) => value?.trim().toLowerCase() || null;
  if (!name(stored.city) || !/^[A-Z]{2}$/.test(stored.country)
    || !Number.isFinite(stored.lat) || Math.abs(stored.lat) > 90
    || !Number.isFinite(stored.lng) || Math.abs(stored.lng) > 180
    || name(input.city) !== name(stored.city) || input.country !== stored.country
    || name(input.neighbourhood) !== name(stored.neighbourhood)
    || (input.providerId && input.providerId !== stored.cityProviderId)) return null;

  return {
    city: stored.city, country: stored.country, lat: stored.lat, lng: stored.lng,
    publicLocation: { neighbourhood: stored.neighbourhood, cityLat: stored.lat, cityLng: stored.lng },
    reuseStored: true as const,
  };
}

export async function geocodeOfferEditLocation(
  input: Parameters<typeof geocodePublicLocation>[0], stored: StoredOfferLocation,
) {
  const retained = retainOfferLocation(input, stored);
  return retained ? { ok: true as const, result: retained } : geocodePublicLocation(input);
}

export async function geocodePublicLocation(input: {
  city: string; country: string; providerId?: string; neighbourhood: string | null;
}): Promise<GeocodeOutcome> {
  const lookup = await lookupPlaceSuggestions(input.city, 12);
  if (!lookup.ok) {
    return { ok: false, reason: "unavailable", message: "City lookup is temporarily unavailable. Please try again." };
  }
  const candidates = lookup.places.filter(city => city.name.toLowerCase() === input.city.toLowerCase() &&
    city.country === input.country && (!input.providerId || city.providerId === input.providerId));
  const city = candidates.length === 1 ? candidates[0] : null;
  const areas = city ? areasFor(city.name, city.country) : [];
  if (!city) {
    return { ok: false, reason: "not_found", message: "Choose a city from the suggestions." };
  }
  const district = areas.find(area => input.neighbourhood?.trim().toLowerCase() === area.toLowerCase()) ?? null;
  const districtLookup = district ? await photon({ q: `${district}, ${city.name}`, limit: "10" }) : null;
  const districtFeatures = districtLookup?.ok ? districtLookup.features : [];
  const locality = districtFeatures.find(({ properties: p, geometry }) =>
    p.countrycode === city.country && p.name?.toLowerCase() === district?.toLowerCase() &&
    !p.street && !p.housenumber &&
    ((p.osm_key === "place" && ["neighbourhood", "suburb", "quarter", "city_district"].includes(p.osm_value ?? ""))
      || (p.osm_key === "boundary" && p.osm_value === "administrative")) &&
    geometry.coordinates[0] >= city.bbox.west && geometry.coordinates[0] <= city.bbox.east &&
    geometry.coordinates[1] >= city.bbox.south && geometry.coordinates[1] <= city.bbox.north);
  const [lng, lat] = locality?.geometry.coordinates ?? [city.lng, city.lat];
  return { ok: true, result: {
    city: city.name, country: city.country, lat, lng,
    displayName: district ? `${district}, ${city.name}` : city.name,
    publicLocation: { cityProviderId: city.providerId, neighbourhood: district, cityLat: city.lat, cityLng: city.lng },
  } };
}
