import type { PropertyDetails } from "./property-details";
import { meetsAccommodationRequirements, type AccommodationCapabilities, type AccommodationRequirements } from "./explore-filters";
import { formatRequestedPeriods, requestPeriods } from "./request-periods";
import { mergeBlocks, totalNights } from "./blocks";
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
import { budgetPerNight, formatRate, quoteForStay, stayPricePerNight, totalBudgetForStay, type FixedStayPrice, type Prices, type PricePeriod } from "./pricing";
import { budgetPerNightCents, SEARCH_RADIUS_M, type HousingRequest } from "./requests";
import { distanceM } from "./swap";

export type PeopleRequest = Pick<HousingRequest,
  "checkIn" | "checkOut" | "guests" | "roomType" | "maxBudgetCents" | "budgetPeriod" | "currency" | "cityLat" | "cityLng"> & Partial<Pick<HousingRequest, "requestedPeriods" | "budgetStartDay" | "budgetEndDay" | "preferredAmenities">> & AccommodationRequirements;

export interface PeopleCriteria {
  availability?: { startDay: number; endDay: number }[];
  fixedStayPrice?: FixedStayPrice | null;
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
  requireKnownBudget?: boolean;
  capabilities?: AccommodationCapabilities;
  amenities?: Readonly<PropertyDetails["amenities"]>;
  prices?: Prices;
  minNights?: number | null;
  maxNights?: number | null;
  currency?: string | null;
  /** What the host offers. */
  roomType?: "whole_flat" | "shared" | null;
  roomTypes?: import("./explore-filters").HomeType[];
}

export interface PeopleMatch<R> {
  request: R;
  reasons: string[];
  unknown?: boolean;
  /** How well the person fits, 0–100; 100 only when nothing is off. */
  fit: number;
}

export function matchPeople<R extends PeopleRequest>(requests: R[], c: PeopleCriteria): {
  exact: PeopleMatch<R>[]; near: PeopleMatch<R>[];
} {
  const exact: PeopleMatch<R>[] = [];
  const near: PeopleMatch<R>[] = [];
  const availability = c.availability ? mergeBlocks(c.availability)
    : c.checkIn != null && c.checkOut != null && c.checkOut > c.checkIn
      ? [{ startDay: c.checkIn, endDay: c.checkOut }] : [];
  for (const r of requests) {
    // Place and type are hard: someone looking in Hamburg isn't close to Berlin.
    if (c.near && distanceM(c.near, { lat: r.cityLat, lng: r.cityLng }) > SEARCH_RADIUS_M) continue;
    if (c.roomTypes?.length && r.roomType !== "either" && !c.roomTypes.includes(r.roomType)) continue;
    if (c.roomType && r.roomType !== "either" && r.roomType !== c.roomType) continue;

    if (c.capabilities && !meetsAccommodationRequirements(c.capabilities, r)) continue;
    if (c.amenities && r.preferredAmenities?.some(key => !c.amenities?.includes(key))) continue;
    const comparesPrice = c.fixedStayPrice || c.prices || c.priceCents != null;
    if (comparesPrice && c.currency && r.maxBudgetCents !== null && c.currency !== r.currency) continue;

    if (c.guests && r.guests > c.guests) continue;
    const reasons: string[] = [];
    let unknown = false;
    let dateShare = 1;
    let otherFails = 0;
    const periods = requestPeriods(r);
    const fixed = c.fixedStayPrice;
    if (periods.some(({ startDay, endDay }) =>
      (c.minNights != null && endDay - startDay < c.minNights) ||
      (c.maxNights != null && endDay - startDay > c.maxNights))) continue;
    if (fixed && !periods.some(period => period.startDay === fixed.startDay && period.endDay === fixed.endDay)) continue;
    if (availability.length > 0) {
      const overlap = periods.reduce((nights, period) => nights + availability.reduce((total, available) =>
        total + Math.max(0, Math.min(period.endDay, available.endDay) - Math.max(period.startDay, available.startDay)), 0), 0);
      if (overlap < 1) continue;
      const requested = totalNights(periods);
      if (overlap < requested) {
        reasons.push(`Needs ${formatRequestedPeriods(r).replaceAll(" to ", "–")}; ${overlap} ${overlap === 1 ? "night overlaps" : "nights overlap"}`);
        dateShare = overlap / requested;
      }
    }
    if (r.budgetPeriod === "total" && comparesPrice) {
      const total = periods.length === 1 ? totalBudgetForStay(r, {
        checkIn: periods[0].startDay, checkOut: periods[0].endDay,
      }) : undefined;
      if (total === undefined) {
        unknown = true;
        reasons.push("The total budget was set for different dates.");
      } else {
        const span = { checkIn: periods[0].startDay, checkOut: periods[0].endDay };
        const quoted = fixed?.cents ?? quoteForStay(c.prices ?? {
          priceNightCents: c.pricePeriod === "night" ? c.priceCents ?? null : null,
          priceWeekCents: c.pricePeriod === "week" ? c.priceCents ?? null : null,
          priceMonthCents: c.pricePeriod === "month" ? c.priceCents ?? null : null,
        }, span)?.totalCents;
        if (quoted === undefined) {
          unknown = true;
          reasons.push("The total rent for these dates is unknown.");
        } else if (quoted > total) {
          reasons.push(`Budget ${formatRate(total, "total", r.currency)}, under your total price`);
          otherFails++;
        }
      }
    } else if (fixed && r.maxBudgetCents !== null && r.budgetPeriod && (!c.currency || c.currency === r.currency)) {
      const span = { checkIn: fixed.startDay, checkOut: fixed.endDay };
      const budget = budgetPerNightCents(r.maxBudgetCents, r.budgetPeriod, span)! * (fixed.endDay - fixed.startDay);
      if (budget < fixed.cents) {
        reasons.push(`Budget ${formatRate(r.maxBudgetCents, r.budgetPeriod, r.currency)}, under your total price`);
        otherFails++;
      }
    } else if (c.priceCents != null && c.pricePeriod && r.maxBudgetCents !== null && r.budgetPeriod
        && (!c.currency || c.currency === r.currency)) {
      const { maxBudgetCents, budgetPeriod } = r;
      const overBudget = periods.some(({ startDay, endDay }) => {
        const span = { checkIn: startDay, checkOut: endDay };
        const budget = budgetPerNightCents(maxBudgetCents, budgetPeriod, span)!;
        const price = c.prices ? stayPricePerNight(c.prices, span) : budgetPerNight(c.priceCents!, c.pricePeriod!, span);
        return budget < price;
      });
      if (overBudget) {
        reasons.push(`Budget ${formatRate(r.maxBudgetCents, r.budgetPeriod, r.currency)}, under your price`);
        otherFails++;
      }
    }
    if (c.requireKnownBudget && comparesPrice && (r.maxBudgetCents === null || !r.budgetPeriod)) {
      reasons.push("Budget not specified");
      otherFails++;
    }
    const fit = Math.min(unknown ? 99 : 100, personFit(dateShare, otherFails));
    (reasons.length === 0 ? exact : near).push({ request: r, reasons, fit, ...(unknown ? { unknown } : {}) });
  }
  return { exact, near };
}

/**
 * A freshly posted home as a host's search: its place, its first free
 * stretch, its size and type, and its first quoted rate.
 */
export function criteriaForListing(l: {
  lat: number; lng: number; currency: string; maxGuests: number | null; roomType: "whole_flat" | "shared";
  blocks: { startDay: number; endDay: number }[];
  fixedStayPrice?: FixedStayPrice | null;
  propertyDetails?: PropertyDetails | null;
  priceNightCents: number | null; priceWeekCents: number | null; priceMonthCents: number | null;
} & AccommodationCapabilities & { minNights?: number | null; maxNights?: number | null }): PeopleCriteria {
  const first = [...l.blocks].sort((a, b) => a.startDay - b.startDay)[0];
  const rate: [PricePeriod, number] | undefined =
    l.priceNightCents !== null ? ["night", l.priceNightCents]
    : l.priceWeekCents !== null ? ["week", l.priceWeekCents]
    : l.priceMonthCents !== null ? ["month", l.priceMonthCents] : undefined;
  return {
    availability: l.blocks,
    ...(l.fixedStayPrice ? { fixedStayPrice: l.fixedStayPrice } : {}),
    checkIn: first ? first.startDay : null,
    checkOut: first ? first.endDay : null,
    guests: l.maxGuests,
    near: { lat: l.lat, lng: l.lng },
    priceCents: rate ? rate[1] : null,
    pricePeriod: rate ? rate[0] : null,
    currency: l.currency,
    roomType: l.roomType,
    ...(l.propertyDetails !== undefined ? { amenities: l.propertyDetails?.amenities ?? [] } : {}),
    ...(l.anmeldung !== undefined || l.petsAllowed !== undefined || l.flintaOnly !== undefined
      ? { prices: l, minNights: l.minNights, maxNights: l.maxNights, capabilities: { anmeldung: l.anmeldung, petsAllowed: l.petsAllowed, flintaOnly: l.flintaOnly } }
      : {}),
  };
}

/**
 * The member's own search post that already covers this search: same city
 * (or within reach of it) and overlapping dates. Pass active posts only.
 */
export function ownCoveringSearch<R extends Pick<HousingRequest, "city" | "cityLat" | "cityLng" | "checkIn" | "checkOut"> & Partial<Pick<HousingRequest, "requestedPeriods">>>(
  own: R[], s: { city: string | null; near: { lat: number; lng: number } | null; checkIn: number; checkOut: number },
): R | null {
  return own.find((r) => {
    const sameCity = (s.city !== null && r.city.trim().toLowerCase() === s.city.trim().toLowerCase())
      || (s.near !== null && distanceM(s.near, { lat: r.cityLat, lng: r.cityLng }) <= SEARCH_RADIUS_M);
    return sameCity && requestPeriods(r).some(({ startDay, endDay }) => startDay < s.checkOut && s.checkIn < endDay);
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
