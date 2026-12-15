/**
 * Explore's one location filter: continent, then country, then city, built
 * only from places that have posts up, with how many. Pure, so it's tested.
 */

const CONTINENT_OF: Record<string, string> = {
  // Europe
  AL: "EU", AD: "EU", AT: "EU", BA: "EU", BE: "EU", BG: "EU", BY: "EU", CH: "EU", CY: "EU", CZ: "EU", DE: "EU",
  DK: "EU", EE: "EU", ES: "EU", FI: "EU", FR: "EU", GB: "EU", GR: "EU", HR: "EU", HU: "EU", IE: "EU", IS: "EU",
  IT: "EU", LI: "EU", LT: "EU", LU: "EU", LV: "EU", MC: "EU", MD: "EU", ME: "EU", MK: "EU", MT: "EU", NL: "EU",
  NO: "EU", PL: "EU", PT: "EU", RO: "EU", RS: "EU", SE: "EU", SI: "EU", SK: "EU", SM: "EU", UA: "EU", VA: "EU",
  XK: "EU", TR: "EU", GE: "EU",
  // North America
  US: "NA", CA: "NA", MX: "NA", CR: "NA", PA: "NA", GT: "NA", CU: "NA", DO: "NA", JM: "NA",
  // South America
  AR: "SA", BR: "SA", CL: "SA", CO: "SA", PE: "SA", UY: "SA", EC: "SA", BO: "SA", PY: "SA", VE: "SA",
  // Asia
  CN: "AS", JP: "AS", KR: "AS", IN: "AS", ID: "AS", TH: "AS", VN: "AS", PH: "AS", MY: "AS", SG: "AS", IL: "AS",
  AE: "AS", TW: "AS", HK: "AS", LK: "AS", NP: "AS", KH: "AS",
  // Africa
  ZA: "AF", EG: "AF", MA: "AF", KE: "AF", NG: "AF", GH: "AF", TN: "AF", TZ: "AF", SN: "AF",
  // Oceania
  AU: "OC", NZ: "OC",
};

export const CONTINENT_NAME: Record<string, string> = {
  EU: "Europe", NA: "North America", SA: "South America", AS: "Asia", AF: "Africa", OC: "Oceania", XX: "Elsewhere",
};

export function continentOf(country: string): string {
  return CONTINENT_OF[country.toUpperCase()] ?? "XX";
}

export function countryName(code: string, locale = "en"): string {
  try { return new Intl.DisplayNames([locale], { type: "region" }).of(code.toUpperCase()) ?? code; } catch { return code; }
}

export interface Place { country: string; city: string }
export interface Picked { continent: string | null; country: string | null; city: string | null }
export interface Option { value: string; label: string; count: number }

const key = (s: string) => s.trim().toLowerCase();

/** The picked place from the URL, kept only if it exists in the data and is consistent. */
export function readPicked(raw: { continent?: unknown; country?: unknown; city?: unknown }, places: Place[]): Picked {
  const str = (v: unknown) => (typeof v === "string" && v !== "" ? v : null);
  let continent = str(raw.continent);
  let country = str(raw.country)?.toUpperCase() ?? null;
  let city = str(raw.city);
  if (country && !places.some((p) => p.country === country)) country = null;
  if (country) continent = continentOf(country);
  if (continent && !places.some((p) => continentOf(p.country) === continent)) continent = null;
  if (city && !(country && places.some((p) => p.country === country && key(p.city) === key(city!)))) city = null;
  if (city) city = places.find((p) => p.country === country && key(p.city) === key(city!))!.city;
  return { continent, country, city };
}

/** Does a post sit in the picked place? */
export function inPicked(p: Place, picked: Picked): boolean {
  if (picked.continent && continentOf(p.country) !== picked.continent) return false;
  if (picked.country && p.country !== picked.country) return false;
  if (picked.city && key(p.city) !== key(picked.city)) return false;
  return true;
}

function counted(values: [string, string][]): Option[] {
  const m = new Map<string, Option>();
  for (const [value, label] of values) {
    const o = m.get(value) ?? { value, label, count: 0 };
    o.count++;
    m.set(value, o);
  }
  return [...m.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

/** The three lists: continents always; countries in the picked continent; cities in the picked country. */
export function locationOptions(places: Place[], picked: Picked) {
  const continents = counted(places.map((p) => [continentOf(p.country), CONTINENT_NAME[continentOf(p.country)]]));
  const countries = picked.continent
    ? counted(places.filter((p) => continentOf(p.country) === picked.continent).map((p) => [p.country, countryName(p.country)]))
    : [];
  const cities = picked.country
    ? counted(places.filter((p) => p.country === picked.country).map((p) => [p.city, p.city]))
    : [];
  return { continents, countries, cities };
}
