/**
 * Explore → People: members' open home searches, seen from a host's side.
 *
 * The same fields as the home search, read the other way round: the place
 * and dates are what the host has free, the price is what they'd ask, the
 * type is what they offer, and "people" is how many they can take. A search
 * fits when the person's dates sit inside the host's, their budget reaches
 * the price, and their type and party size work. Overlapping dates or a
 * budget that falls short make a near match, with the reason, as on Places.
 */
import { formatRange } from "./dates";
import { budgetPerNight, formatRate, type PricePeriod } from "./pricing";
import { budgetPerNightCents, SEARCH_RADIUS_M, type HousingRequest } from "./requests";
import { distanceM } from "./swap";

export type PeopleRequest = Pick<HousingRequest,
  "checkIn" | "checkOut" | "guests" | "roomType" | "maxBudgetCents" | "budgetPeriod" | "currency" | "cityLat" | "cityLng">;

export interface PeopleCriteria {
  /** The host's free dates, as day numbers; both or neither. */
  checkIn?: number | null;
  checkOut?: number | null;
  /** How many people the host can take. */
  guests?: number | null;
  /** The host's place; searches whose city centre is within reach. */
  near?: { lat: number; lng: number } | null;
  /** What the host would ask, in the place's currency, for one `pricePeriod`. */
  priceCents?: number | null;
  pricePeriod?: PricePeriod | null;
  currency?: string | null;
  /** What the host offers. */
  roomType?: "whole_flat" | "shared" | null;
}

export interface PeopleMatch<R> { request: R; reasons: string[] }

export function matchPeople<R extends PeopleRequest>(requests: R[], c: PeopleCriteria): {
  exact: PeopleMatch<R>[]; near: PeopleMatch<R>[];
} {
  const exact: PeopleMatch<R>[] = [];
  const near: PeopleMatch<R>[] = [];
  const hasDates = c.checkIn != null && c.checkOut != null && c.checkOut > c.checkIn;
  for (const r of requests) {
    // Place and type are hard: someone looking in Hamburg isn't close to Berlin.
    if (c.near && distanceM(c.near, { lat: r.cityLat, lng: r.cityLng }) > SEARCH_RADIUS_M) continue;
    if (c.roomType && r.roomType !== "either" && r.roomType !== c.roomType) continue;

    const reasons: string[] = [];
    if (hasDates) {
      const overlap = Math.min(r.checkOut, c.checkOut!) - Math.max(r.checkIn, c.checkIn!);
      if (overlap < 1) continue;
      if (r.checkIn < c.checkIn! || r.checkOut > c.checkOut!) {
        reasons.push(`Needs ${formatRange(r.checkIn, r.checkOut)}; ${overlap} ${overlap === 1 ? "night overlaps" : "nights overlap"} with yours`);
      }
    }
    if (c.guests && r.guests > c.guests) {
      reasons.push(`${r.guests} people, you have room for ${c.guests}`);
    }
    if (c.priceCents != null && c.pricePeriod && r.maxBudgetCents !== null && r.budgetPeriod
        && (!c.currency || c.currency === r.currency)) {
      // Both per night over the person's own stay, so months are calendar months.
      const budget = budgetPerNightCents(r.maxBudgetCents, r.budgetPeriod, r)!;
      const price = budgetPerNight(c.priceCents, c.pricePeriod, r);
      if (budget < price) {
        reasons.push(`Budget ${formatRate(r.maxBudgetCents, r.budgetPeriod, r.currency)}, under your price`);
      }
    }
    (reasons.length === 0 ? exact : near).push({ request: r, reasons });
  }
  return { exact, near };
}
