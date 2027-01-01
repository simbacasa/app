import { createHmac } from "node:crypto";
import { findArea, areasFor } from "./areas";
import { requireEnv } from "./env";
import { geoapify, words, type LookupFailure } from "./geo";
import { sphericalDistanceM } from "./search-distance";
import { STREET_AREA_RADIUS_M, type PickedStreet, type StreetArea, type StreetSuggestion } from "./street-suggestions";

/** The parts of a Geoapify street or address result we use. */
interface FoundStreet {
  street?: string;
  housenumber?: string;
  suburb?: string;
  quarter?: string;
  district?: string;
  postcode?: string;
  city?: string;
  country_code?: string;
  result_type?: string;
  rank?: { match_type?: string; confidence_building_level?: number };
  lat: number;
  lon: number;
}

type City = { city: string; country: string; lat: number; lng: number };

/** How far around the city's centre streets are offered. */
const CITY_RADIUS_M = 30_000;
/** Results with the same name this close together, or in the same part of the city, are one street. */
const SAME_STREET_M = 1_500;
/** The circle's centre is never closer to the home than this. */
const MIN_SHIFT_M = 120;
/** Room to the edge, for a home a few doors from the point we know. */
const MARGIN_M = 100;

/**
 * The middle of the circle shown for a home, moved away from the point on the street we know. The shift is the same
 * every time a host picks this street, so saving again gives nothing away, and it can't be worked
 * out without our key. The host is part of it: nobody else gets the same shift for the same street.
 */
export function streetArea(point: StreetArea, hostId: string, street: City & { street: string }): StreetArea {
  const digest = createHmac("sha256", requireEnv("BETTER_AUTH_SECRET"))
    .update(["street-area:v1", hostId, street.country, words(street.city), words(street.street)].join("|")).digest();
  const part = (offset: number) => digest.readUIntBE(offset, 6) / 2 ** 48;
  const max = STREET_AREA_RADIUS_M - MARGIN_M;
  // Spread evenly over the ring, not bunched up near its inner edge.
  const shift = Math.sqrt(MIN_SHIFT_M ** 2 + part(0) * (max ** 2 - MIN_SHIFT_M ** 2));
  const bearing = 2 * Math.PI * part(6);
  const metresPerDegree = 111_195;
  const round = (value: number) => Math.round(value * 1e4) / 1e4;
  return {
    lat: round(point.lat + shift * Math.cos(bearing) / metresPerDegree),
    lng: round(point.lng + shift * Math.sin(bearing) / (metresPerDegree * Math.cos(point.lat * Math.PI / 180))),
  };
}

const pointOf = ({ lat, lon }: FoundStreet) => ({ lat, lng: lon });

const placeOf = (street: FoundStreet) => street.suburb ?? street.quarter ?? street.district;
/** For a number it doesn't know, Geoapify answers with the street but repeats the number. */
const foundNumber = ({ housenumber, result_type, rank }: FoundStreet) => Boolean(housenumber) && result_type !== "street"
  && rank?.match_type !== "match_by_street" && rank?.confidence_building_level !== 0;
const sameName = (a: string, b: string) => words(a) === words(b);

/** Which of the neighbourhoods we offer a street is in, as far as we can tell. */
function neighbourhoodOf({ city, country }: City, parts: FoundStreet[], point: StreetArea) {
  const areas = areasFor(city, country);
  const named = areas.filter(area => parts.some(part =>
    [part.suburb, part.quarter, part.district].some(name => name && words(name) === words(area))));
  if (named.length) return named;
  const nearest = areas.map(area => ({ area, distance: sphericalDistanceM(point, findArea(city, country, area)!) }))
    .sort((a, b) => a.distance - b.distance);
  // Close to one and well away from the others. Anything less clear is the host's to know.
  return nearest[0]?.distance < 1_000 && (!nearest[1] || nearest[1].distance > 2 * nearest[0].distance) ? [nearest[0].area] : [];
}

async function find(kind: "autocomplete" | "search", params: Record<string, string>, city: City, signal?: AbortSignal):
  Promise<{ ok: true; streets: FoundStreet[] } | LookupFailure> {
  const lookup = await geoapify<{ results?: (FoundStreet | null)[] }>(`/v1/geocode/${kind}`, {
    ...params, limit: "20", format: "json", bias: `proximity:${city.lng},${city.lat}`,
  }, signal);
  if (!lookup.ok) return lookup;
  const results = lookup.body?.results;
  if (!Array.isArray(results) || results.some(result => !result)) return { ok: false, reason: "invalid_response" };
  return { ok: true, streets: (results as FoundStreet[]).filter(result => result.street
    && result.country_code?.toUpperCase() === city.country && Number.isFinite(result.lat) && Number.isFinite(result.lon)) };
}

/** Streets in a city for what a host has typed so far, each with its circle. A neighbourhood picks the nearest part of a long street. */
export async function lookupStreets(query: string, { neighbourhood, ...city }: City & { neighbourhood?: string }, hostId: string, signal?: AbortSignal):
  Promise<{ ok: true; streets: StreetSuggestion[] } | LookupFailure> {
  const lookup = await find("autocomplete", {
    text: query, type: "street",
    filter: `circle:${city.lng},${city.lat},${CITY_RADIUS_M}|countrycode:${city.country.toLowerCase()}`,
  }, city, signal);
  if (!lookup.ok) return lookup;
  // The circle reaches into neighbouring towns. They only count when the city itself has no such street.
  const inCity = lookup.streets.filter(street => street.city && words(street.city) === words(city.city));

  // Long streets come back in parts, and not always all of them.
  let groups: FoundStreet[][] = [];
  for (const street of inCity.length ? inCity : lookup.streets) {
    const belongs = (group: FoundStreet[]) => sameName(group[0].street!, street.street!) && group.some(part =>
      (placeOf(part) && placeOf(part) === placeOf(street)) || sphericalDistanceM(pointOf(part), pointOf(street)) < SAME_STREET_M);
    const same = groups.filter(belongs);
    if (same.length) {
      same[0].push(...same.slice(1).flat(), street);
      groups = groups.filter(group => !same.slice(1).includes(group));
    } else groups.push([street]);
  }
  const area = findArea(city.city, city.country, neighbourhood ?? null);
  return { ok: true, streets: groups.slice(0, 6).map(parts => {
    const [first] = area ? [...parts].sort((a, b) => sphericalDistanceM(area, pointOf(a)) - sphericalDistanceM(area, pointOf(b))) : parts;
    const places = [...new Set(parts.map(placeOf).filter(place => place !== undefined))];
    return {
      name: first.street!,
      detail: [...new Set([...places.slice(0, 2), parts.length === 1 ? first.postcode : null, first.city])].filter(Boolean).join(", "),
      ...pointOf(first), places,
      neighbourhoods: neighbourhoodOf(city, parts, pointOf(first)),
      area: streetArea(pointOf(first), hostId, { ...city, street: first.street! }),
    };
  }) };
}

/** The circle and neighbourhood for a home near this number, or none when the street has no such number. */
export async function lookupStreetNumber(street: PickedStreet, number: string, city: City, hostId: string, signal?: AbortSignal):
  Promise<{ ok: true; area: StreetArea | null; neighbourhoods: string[] } | LookupFailure> {
  const lookup = await find("search", {
    housenumber: number, street: street.name, city: city.city,
    filter: `circle:${street.lng},${street.lat},8000|countrycode:${city.country.toLowerCase()}`,
  }, { ...city, lat: street.lat, lng: street.lng }, signal);
  if (!lookup.ok) return lookup;
  const digits = (text: string) => text.match(/\d+/)?.[0];
  // Berlin has two streets called Weserstraße, 3 km apart: the number has to be on the one that was picked.
  const [home] = lookup.streets
    .filter(result => foundNumber(result) && digits(result.housenumber!) === digits(number) && sameName(result.street!, street.name))
    .map(result => ({ result, point: pointOf(result), here: street.places.includes(placeOf(result) ?? ""), distance: sphericalDistanceM(street, pointOf(result)) }))
    .filter(({ here, distance }) => here || distance < SAME_STREET_M)
    .sort((a, b) => Number(b.here) - Number(a.here) || a.distance - b.distance);
  return { ok: true, area: home ? streetArea(home.point, hostId, { ...city, street: street.name }) : null,
    neighbourhoods: home ? neighbourhoodOf(city, [home.result], home.point) : [] };
}
