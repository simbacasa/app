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

export interface PeopleMatch<R> {
  request: R;
  reasons: string[];
  /** How well the person fits, 0–100; 100 only when nothing is off. */
  fit: number;
}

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
    let dateShare = 1;
    let otherFails = 0;
    if (hasDates) {
      const overlap = Math.min(r.checkOut, c.checkOut!) - Math.max(r.checkIn, c.checkIn!);
      if (overlap < 1) continue;
      if (r.checkIn < c.checkIn! || r.checkOut > c.checkOut!) {
        reasons.push(`Needs ${formatRange(r.checkIn, r.checkOut).replace(" to ", "–")}; ${overlap} ${overlap === 1 ? "night overlaps" : "nights overlap"}`);
        dateShare = overlap / Math.max(1, r.checkOut - r.checkIn);
      }
    }
    if (c.guests && r.guests > c.guests) {
      reasons.push(`${r.guests} people, you have room for ${c.guests}`);
      otherFails++;
    }
    if (c.priceCents != null && c.pricePeriod && r.maxBudgetCents !== null && r.budgetPeriod
        && (!c.currency || c.currency === r.currency)) {
      // Both per night over the person's own stay, so months are calendar months.
      const budget = budgetPerNightCents(r.maxBudgetCents, r.budgetPeriod, r)!;
      const price = budgetPerNight(c.priceCents, c.pricePeriod, r);
      if (budget < price) {
        reasons.push(`Budget ${formatRate(r.maxBudgetCents, r.budgetPeriod, r.currency)}, under your price`);
        otherFails++;
      }
    }
    const fit = personFit(dateShare, otherFails);
    (reasons.length === 0 ? exact : near).push({ request: r, reasons, fit });
  }
  return { exact, near };
}

/**
 * A freshly posted home as a host's search: its place, its first free
 * stretch, its size and type, and its first quoted rate.
 */
export function criteriaForListing(l: {
  lat: number; lng: number; currency: string; maxGuests: number; roomType: "whole_flat" | "shared";
  blocks: { startDay: number; endDay: number }[];
  priceNightCents: number | null; priceWeekCents: number | null; priceMonthCents: number | null;
}): PeopleCriteria {
  const first = [...l.blocks].sort((a, b) => a.startDay - b.startDay)[0];
  const rate: [PricePeriod, number] | undefined =
    l.priceNightCents !== null ? ["night", l.priceNightCents]
    : l.priceWeekCents !== null ? ["week", l.priceWeekCents]
    : l.priceMonthCents !== null ? ["month", l.priceMonthCents] : undefined;
  return {
    checkIn: first ? first.startDay : null,
    checkOut: first ? first.endDay : null,
    guests: l.maxGuests,
    near: { lat: l.lat, lng: l.lng },
    priceCents: rate ? rate[1] : null,
    pricePeriod: rate ? rate[0] : null,
    currency: l.currency,
    roomType: l.roomType,
  };
}

/**
 * The member's own search post that already covers this search: same city
 * (or within reach of it) and overlapping dates. Pass active posts only.
 */
export function ownCoveringSearch<R extends Pick<HousingRequest, "city" | "cityLat" | "cityLng" | "checkIn" | "checkOut">>(
  own: R[], s: { city: string | null; near: { lat: number; lng: number } | null; checkIn: number; checkOut: number },
): R | null {
  return own.find((r) => {
    const sameCity = (s.city !== null && r.city.trim().toLowerCase() === s.city.trim().toLowerCase())
      || (s.near !== null && distanceM(s.near, { lat: r.cityLat, lng: r.cityLng }) <= SEARCH_RADIUS_M);
    return sameCity && r.checkIn < s.checkOut && s.checkIn < r.checkOut;
  }) ?? null;
}

/**
 * A person's fit, as on the homes side (fit-meter.ts): with only some of
 * their nights inside yours, the share of their nights you can host, cut by
 * a half for each other thing off (people, budget); otherwise the share of
 * the three that fit. Only a person with nothing off reads 100%.
 */
export function personFit(dateShare: number, otherFails: number): number {
  if (dateShare >= 1 && otherFails === 0) return 100;
  const share = dateShare < 1 ? dateShare * ((2 - otherFails) / 2) : (3 - otherFails) / 3;
  return Math.max(0, Math.min(99, Math.round(share * 100)));
}

/** Best fit first; equal fits keep their order (newest first). */
export function byFit<M extends { fit: number }>(matches: M[]): M[] {
  return matches.map((m, i) => [m, i] as const)
    .sort((a, b) => b[0].fit - a[0].fit || a[1] - b[1]).map(([m]) => m);
}
