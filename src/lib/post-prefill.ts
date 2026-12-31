import { areasFor, normaliseNeighbourhoods } from "./areas";
import { selectedDistricts } from "./noticeboard-search";
import { supportedCurrencies } from "./currency";
/**
 * Share a home's quick start: the few things a host fills in the pop-up,
 * carried in the URL to the post form (through sign-in for visitors).
 * Only these keys survive, each checked, so nothing else rides along.
 */
import { readAmenities, type Amenity } from "./explore-filters";
import { fromDayNumber, toDayNumber } from "./dates";
import { readOpenStart, readStayLength, type StayLength } from "./explore-stay";
import { isPricePeriod, type PricePeriod } from "./pricing";

type Raw = URLSearchParams | Record<string, string | string[] | undefined>;

function get(raw: Raw, key: string): string | null {
  const v = raw instanceof URLSearchParams ? raw.get(key) : raw[key];
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}

function isoDay(v: string | null): number | null {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  try { return toDayNumber(v); } catch { return null; }
}

/** Letters, digits, spaces and common place punctuation; no markup. */
function text(v: string | null, max: number): string | null {
  if (!v) return null;
  const clean = v.replace(/[^\p{L}\p{N}\s,.'’()\-/]/gu, "").replace(/\s+/g, " ").trim().slice(0, max);
  return clean || null;
}

function num(v: string | null, min: number, max: number): number | null {
  if (v === null || !/^-?\d+(\.\d+)?$/.test(v)) return null;
  const n = Number(v);
  return n >= min && n <= max ? n : null;
}

export interface PostPrefill {
  place: string | null;
  city: string | null;
  country: string | null;
  near: { lat: number; lng: number } | null;
  /** Free from (inclusive) and until (exclusive), as day numbers; both or neither. */
  from: number | null;
  until: number | null;
  /** From Explore: a length of stay, anywhere in the period if there is one. */
  stay?: StayLength;
  /** From Explore: a start date without an end date. */
  openStart?: number;
  guests: number | null;
  price: { amount: number; period: PricePeriod } | null;
  roomType: "whole_flat" | "shared" | null;
  preferredAmenities?: Amenity[];
  searchBudgetCurrency?: string;
  searchSwap?: boolean;
  searchAreas?: string[];
}

export function readPostPrefill(raw: Raw): PostPrefill {
  const from = isoDay(get(raw, "checkIn"));
  const until = isoDay(get(raw, "checkOut"));
  const dated = from !== null && until !== null && until > from && until - from <= 731;
  const chosen = Object.fromEntries(["when", "length", "lengthUnit", "moveIn", "earliest", "latest"].flatMap(key => {
    const value = get(raw, key);
    return value ? [[key, value]] : [];
  }));
  const stay = dated ? null : readStayLength(chosen);
  const openStart = dated ? null : readOpenStart(chosen);
  const lat = num(get(raw, "lat"), -90, 90);
  const lng = num(get(raw, "lng"), -180, 180);
  const country = get(raw, "country")?.toUpperCase() ?? null;
  const guests = num(get(raw, "guests"), 1, 20);
  const amount = num(get(raw, "maxPrice"), 1, 1_000_000);
  const unit = get(raw, "budgetUnit");
  const roomType = get(raw, "roomType");
  const city = text(get(raw, "city"), 80);
  const budgetCurrency = get(raw, "budgetCurrency");
  const preferredAmenities = readAmenities(get(raw, "amenities"));
  const searchAreas = city && country
    ? normaliseNeighbourhoods(selectedDistricts(get(raw, "districts")), areasFor(city, country))
    : [];
  return {
    ...(stay ? { stay } : {}),
    ...(openStart !== null ? { openStart } : {}),
    ...(budgetCurrency && supportedCurrencies.includes(budgetCurrency) ? { searchBudgetCurrency: budgetCurrency } : {}),
    ...(get(raw, "swap") === "1" ? { searchSwap: true } : {}),
    ...(searchAreas.length ? { searchAreas } : {}),
    ...(preferredAmenities.length ? { preferredAmenities } : {}),
    place: text(get(raw, "place"), 120),
    city,
    country: country && /^[A-Z]{2}$/.test(country) ? country : null,
    near: lat !== null && lng !== null ? { lat, lng } : null,
    from: dated ? from : null,
    until: dated ? until : null,
    guests: guests !== null && Number.isInteger(guests) ? guests : null,
    // A price is in the place's currency, so like the search it needs a city.
    price: amount !== null && city ? { amount: Math.round(amount * 100) / 100, period: isPricePeriod(unit) ? unit : "night" } : null,
    roomType: roomType === "whole_flat" || roomType === "shared" ? roomType : null,
  };
}

/** The checked values as a query string ("" when there are none). */
export function postPrefillQuery(raw: Raw): string {
  const p = readPostPrefill(raw);
  const q = new URLSearchParams();
  if (p.place) q.set("place", p.place);
  if (p.city) q.set("city", p.city);
  if (p.country) q.set("country", p.country);
  if (p.near) { q.set("lat", String(p.near.lat)); q.set("lng", String(p.near.lng)); }
  if (p.from !== null && p.until !== null) {
    q.set("checkIn", get(raw, "checkIn")!);
    q.set("checkOut", get(raw, "checkOut")!);
  }
  if (p.stay) {
    q.set("when", "length");
    q.set("length", String(p.stay.amount));
    q.set("lengthUnit", p.stay.unit);
    const earliest = p.stay.moveIn ?? p.stay.earliest;
    if (earliest != null) q.set("earliest", fromDayNumber(earliest));
    if (p.stay.latest != null) q.set("latest", fromDayNumber(p.stay.latest));
  } else if (p.openStart !== undefined) {
    q.set("when", "from");
    q.set("earliest", fromDayNumber(p.openStart));
  }
  if (p.guests !== null) q.set("guests", String(p.guests));
  if (p.price) { q.set("maxPrice", String(p.price.amount)); q.set("budgetUnit", p.price.period); }
  if (p.preferredAmenities?.length) q.set("amenities", p.preferredAmenities.join("|"));
  if (p.searchBudgetCurrency) q.set("budgetCurrency", p.searchBudgetCurrency);
  if (p.searchAreas?.length) q.set("districts", p.searchAreas.join("|"));
  if (p.searchSwap) q.set("swap", "1");
  if (p.roomType) q.set("roomType", p.roomType);
  return q.toString();
}

/** The post form, filled in from the quick start. */
export function postFormHref(raw: Raw): string {
  const q = postPrefillQuery(raw);
  return q ? `/new?${q}` : "/new";
}

/** The post-a-search form, filled in from a search a member just ran. */
export function searchPostHref(raw: Raw): string {
  const q = postPrefillQuery(raw);
  return q ? `/requests/new?${q}` : "/requests/new";
}
