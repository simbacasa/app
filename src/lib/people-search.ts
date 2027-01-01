import { neighbourhoodFit, neighbourhoodFitReason } from "./neighbourhood-fit";
import { withinRadius } from "./search-distance";
import { matchConfirmationReasons } from "./match-certainty";
import { countFlexibleNights } from "./matching";
import { availabilityThrough, openEndedBudget } from "./open-ended-availability";
import { accommodationQuote, ownUnknownCostCopy, type AccommodationCosts } from "./accommodation-cost";
import { todayInBerlin } from "./dates";
import { convertIndicative, type RateSnapshot } from "./exchange-rates";
import type { PropertyDetails } from "./property-details";
import { meetsAccommodationRequirements, type AccommodationCapabilities, type AccommodationRequirements } from "./explore-filters";
import { flexibleStays } from "./flexible-search";
import { requestPeriods } from "./request-periods";
import { mergeBlocks } from "./blocks";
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
import { budgetPerNight, formatRate, quoteForStay, stayPricePerNight, totalBudgetForStay, withinBudget, type FixedStayPrice, type Prices, type PricePeriod } from "./pricing";
import { budgetPerNightCents, SEARCH_RADIUS_M, type HousingRequest } from "./requests";

export type PeopleRequest = Pick<HousingRequest,
  "checkIn" | "checkOut" | "guests" | "roomType" | "maxBudgetCents" | "budgetPeriod" | "currency" | "cityLat" | "cityLng"> & Partial<Pick<HousingRequest, "requestedPeriods" | "flexibleDuration" | "budgetStartDay" | "budgetEndDay" | "preferredAmenities" | "datesFlexible" | "openEndedMinimumNights" | "areas" | "swapListingId">> & AccommodationRequirements;

export interface PeopleCriteria {
  asOfDay?: number;
  /** The home is only there as a swap, so only searches that offer one fit. */
  swapOnly?: boolean;
  district?: { city: string; neighbourhood?: string | null };
  openEndedStartDay?: number | null;
  flexibleDays?: number[];
  availability?: { startDay: number; endDay: number }[];
  fixedStayPrice?: FixedStayPrice | null;
  /** The host's free dates, as day numbers; both or neither. */
  checkIn?: number | null;
  checkOut?: number | null;
  /** How many people the host can take. */
  guests?: number | null;
  /** The host's place; searches whose city centre is within reach. */
  near?: { lat: number; lng: number; radiusM?: number } | null;
  /** What the host would ask, in the place's currency, for one `pricePeriod`. */
  priceCents?: number | null;
  pricePeriod?: PricePeriod | null;
  requireKnownBudget?: boolean;
  capabilities?: AccommodationCapabilities;
  amenities?: Readonly<PropertyDetails["amenities"]>;
  prices?: Prices & AccommodationCosts;
  minNights?: number | null;
  maxNights?: number | null;
  currency?: string | null;
  exchangeRates?: RateSnapshot | null;
  /** What the host offers. */
  roomType?: "whole_flat" | "shared" | null;
  roomTypes?: import("./explore-filters").HomeType[];
}

export interface PeopleMatch<R> {
  request: R;
  reasons: string[];
  unknown?: boolean;
  /** The host's own post leaves something out, which they can add. */
  homeIncomplete?: boolean;
  /** How well the person fits, 0–100; 100 only when nothing is off. */
  fit: number;
  /** Where they come in a list, when that isn't their fit: see noBudgetRank. */
  rank?: number;
}

const noBudgetCopy = { en: "They haven’t given a budget.", de: "Budget nicht angegeben" };

/** A price typed into the filters, as rates. It is the full price, so no costs are left open. */
function typedPrices({ fixedStayPrice: fixed, priceCents, pricePeriod }: PeopleCriteria): Prices & AccommodationCosts | null {
  const night = fixed ? fixed.cents / (fixed.endDay - fixed.startDay) : pricePeriod === "night" ? priceCents : null;
  if (!fixed && (priceCents == null || !pricePeriod)) return null;
  return {
    priceNightCents: night ?? null,
    priceWeekCents: !fixed && pricePeriod === "week" ? priceCents ?? null : null,
    priceMonthCents: !fixed && pricePeriod === "month" ? priceCents ?? null : null,
    mandatoryCosts: "None", utilityStatus: "included",
  };
}

export function matchPeople<R extends PeopleRequest>(requests: R[], c: PeopleCriteria, locale: "en" | "de" = "en"): {
  exact: PeopleMatch<R>[]; near: PeopleMatch<R>[];
} {
  const de = locale === "de";
  const exact: PeopleMatch<R>[] = [];
  const near: PeopleMatch<R>[] = [];
  const availability = c.availability ? mergeBlocks(c.availability)
    : c.checkIn != null && c.checkOut != null && c.checkOut > c.checkIn
      ? [{ startDay: c.checkIn, endDay: c.checkOut }] : [];
  for (const r of requests) {
    // Place and type are hard: someone looking in Hamburg isn't close to Berlin.
    if (c.near && !withinRadius(c.near, { lat: r.cityLat, lng: r.cityLng }, c.near.radiusM ?? SEARCH_RADIUS_M)) continue;
    if (c.roomTypes?.length && r.roomType !== "either" && !c.roomTypes.includes(r.roomType)) continue;
    if (c.roomType && r.roomType !== "either" && r.roomType !== c.roomType) continue;

    if (c.swapOnly && r.swapListingId == null) continue;
    if (c.capabilities && !meetsAccommodationRequirements(c.capabilities, r)) continue;
    if (c.amenities && r.preferredAmenities?.some(key => !c.amenities?.includes(key))) continue;
    const comparesPrice = c.fixedStayPrice || c.prices || c.priceCents != null;
    const exchangeFactor = comparesPrice && c.currency && r.maxBudgetCents !== null
      ? convertIndicative(1, r.currency, c.currency, c.exchangeRates ?? null, todayInBerlin()) : 1;
    const indicative = c.currency != null && c.currency !== r.currency && exchangeFactor !== undefined;

    if (c.guests && r.guests > c.guests) continue;
    const districtFit = c.district ? neighbourhoodFit(r.areas, c.district.neighbourhood, c.district.city) : "preferred";
    const homeIncomplete = districtFit === "unknown" || c.guests === null && c.availability !== undefined;
    const districtReason = neighbourhoodFitReason(districtFit, locale, "host");
    const fixed = c.fixedStayPrice;
    if (r.checkOut === null) {
      const first = Math.max(r.checkIn, todayInBerlin());
      const minimum = r.openEndedMinimumNights ?? 1;
      const duration = Math.max(minimum, c.minNights ?? 1);
      const constrained = c.availability !== undefined || c.checkIn != null || c.checkOut != null || c.openEndedStartDay != null;
      const openFrom = c.openEndedStartDay;
      if (openFrom != null && !r.datesFlexible && openFrom > first) continue;
      if (c.maxNights != null && c.maxNights < duration) continue;
      const fitsFinite = availability.some(block => {
        const arrival = r.datesFlexible ? Math.max(block.startDay, first) : first;
        return block.startDay <= arrival && block.endDay - arrival >= duration &&
          (!fixed || fixed.startDay === arrival && fixed.endDay === block.endDay);
      });
      if (constrained && openFrom == null && !fitsFinite) continue;
      const offered = c.prices ?? typedPrices(c);
      const { fit: budgetFit, share } = offered ? openEndedBudget(offered, r, c.currency ?? r.currency, c.exchangeRates ?? null)
        : { fit: "unknown" as const, share: 1 };
      const reasons = openFrom == null && constrained
        ? ["Your dates cover their minimum stay. They have no fixed move-out date."]
        : openFrom != null ? ["No fixed end date on either post. Agree the dates directly."] : [];
      reasons.push(...matchConfirmationReasons(0, c.guests === null && c.availability !== undefined, locale, "host"));
      if (districtReason) reasons.push(districtReason);
      if (budgetFit === "over") reasons.push("Your price is above their budget.");
      if (budgetFit === "unknown" && r.maxBudgetCents !== null && comparesPrice) reasons.push("We couldn’t fully compare your price with their budget.");
      const budgetMissing = Boolean(c.requireKnownBudget && comparesPrice && r.maxBudgetCents === null);
      if (budgetMissing) reasons.push(noBudgetCopy[locale]);
      const fit = reasons.length ? personFit(1, Math.min(share, 0.99)) : 100;
      const match = { request: r, reasons, fit, ...(budgetMissing ? { rank: noBudgetRank(1) } : {}), ...(reasons.length && budgetFit !== "over" ? { unknown: true } : {}), ...(homeIncomplete ? { homeIncomplete } : {}) };
      (reasons.length ? near : exact).push(match);
      continue;
    }
    let best: PeopleMatch<R> | undefined;
    const requested = requestPeriods(r);
    const periods = r.flexibleDuration && requested[0]
      ? flexibleStays({ startDay: Math.max(requested[0].startDay, todayInBerlin()), endDay: requested[0].endDay },
        r.flexibleDuration, c.availability !== undefined || c.checkIn != null || c.checkOut != null || c.openEndedStartDay != null
          ? availabilityThrough(availability, c.openEndedStartDay, requested[0].endDay) : requested,
          { ...c, tentativeDays: c.flexibleDays, priceWeekCents: c.prices?.priceWeekCents ?? (c.pricePeriod === "week" ? c.priceCents : null) })
      : requested;
    for (const original of periods) {
      const period = { ...original, startDay: Math.max(original.startDay, c.asOfDay ?? original.startDay) };
      if (period.endDay <= period.startDay) continue;
      const nights = period.endDay - period.startDay;
      if ((c.minNights != null && nights < c.minNights) ||
          (c.maxNights != null && nights > c.maxNights)) continue;
      if (fixed && (period.startDay !== fixed.startDay || period.endDay !== fixed.endDay)) continue;

      const span = { checkIn: period.startDay, checkOut: period.endDay };
      const cost = c.prices ? accommodationQuote(c.prices, span) : null;
      const reasons: string[] = [];
      let unknown = false;
      if (districtReason) {
        reasons.push(districtReason);
        unknown = districtFit === "unknown";
      }
      let dateShare = 1;
      // The budget as a share of the price, when it falls short.
      let priceShare = 1;
      let budgetMissing = false;
      let costsMissing = false;
      const availableForStay = availabilityThrough(availability, c.openEndedStartDay, period.endDay);
      if ((c.availability !== undefined || c.openEndedStartDay != null) && !availableForStay.length) continue;
      if (availableForStay.length > 0) {
        const overlap = Math.max(0, ...availableForStay.map(available =>
          Math.min(period.endDay, available.endDay) - Math.max(period.startDay, available.startDay)));
        if (overlap < 1) continue;
        if (overlap < nights) {
          const dates = formatRange(period.startDay, period.endDay, locale);
          reasons.push(de
            ? `Gesucht: ${dates} · ${overlap} ${overlap === 1 ? "Nacht überschneidet sich" : "Nächte überschneiden sich"}`
            : `Your dates cover ${overlap} of their ${nights} nights (${dates})`);
          dateShare = overlap / nights;
        }
      }
      const confirmation = matchConfirmationReasons(countFlexibleNights(c.flexibleDays ?? [], span),
        c.guests === null && c.availability !== undefined, locale, "host");
      if (confirmation.length) {
        unknown = true;
        reasons.push(...confirmation);
      }
      if (exchangeFactor === undefined) {
        unknown = true;
        reasons.push(de ? "Budgetvergleich ohne aktuellen Wechselkurs nicht möglich." : "Budget comparison unavailable without a current exchange rate.");
      } else if (r.budgetPeriod === "total" && comparesPrice) {
        const total = r.flexibleDuration ? r.maxBudgetCents ?? undefined : totalBudgetForStay(r, span);
        if (total === undefined) {
          unknown = true;
          reasons.push(de ? "Das Gesamtbudget wurde für andere Daten angegeben." : "Their total budget was set for different dates.");
        } else {
          const quoted = cost?.totalCents ?? fixed?.cents ?? quoteForStay(c.prices ?? {
            priceNightCents: c.pricePeriod === "night" ? c.priceCents ?? null : null,
            priceWeekCents: c.pricePeriod === "week" ? c.priceCents ?? null : null,
            priceMonthCents: c.pricePeriod === "month" ? c.priceCents ?? null : null,
          }, span)?.totalCents;
          if (quoted === undefined) {
            unknown = true;
            reasons.push(de ? "Die Gesamtmiete für diese Daten ist unbekannt." : "The total rent for these dates is unknown.");
          } else if (!withinBudget(quoted, total * exchangeFactor)) {
            reasons.push(`${indicative ? "≈ " : ""}Budget ${formatRate(total, "total", r.currency, locale)}, ${de ? "unter deinem Gesamtpreis" : "under your total price"}`);
            priceShare = total * exchangeFactor / quoted;
          }
        }
      } else if (fixed && r.maxBudgetCents !== null && r.budgetPeriod) {
        const budget = budgetPerNightCents(r.maxBudgetCents, r.budgetPeriod, span)! * (fixed.endDay - fixed.startDay);
        const price = cost?.totalCents ?? fixed.cents;
        if (budget * exchangeFactor < price) {
          reasons.push(`${indicative ? "≈ " : ""}Budget ${formatRate(r.maxBudgetCents, r.budgetPeriod, r.currency, locale)}, ${de ? "unter deinem Gesamtpreis" : "under your total price"}`);
          priceShare = budget * exchangeFactor / price;
        }
      } else if ((c.priceCents != null && c.pricePeriod || cost) && r.maxBudgetCents !== null && r.budgetPeriod
         ) {
        const { maxBudgetCents, budgetPeriod } = r;
        const budget = budgetPerNightCents(maxBudgetCents, budgetPeriod, span)!;
        const price = cost ? cost.totalCents / nights : c.prices ? stayPricePerNight(c.prices, span) : budgetPerNight(c.priceCents!, c.pricePeriod!, span);
        if (budget * exchangeFactor < price) {
          reasons.push(`${indicative ? "≈ " : ""}Budget ${formatRate(r.maxBudgetCents, r.budgetPeriod, r.currency, locale)}, ${de ? "unter deinem Preis" : "under your price"}`);
          priceShare = budget * exchangeFactor / price;
        }
      }
      if (cost && !cost.complete && r.maxBudgetCents !== null && r.budgetPeriod) {
        unknown = true;
        costsMissing = true;
        reasons.push(ownUnknownCostCopy[locale]);
      }
      if (comparesPrice && r.maxBudgetCents !== null && r.budgetPeriod && !cost && c.prices) {
        unknown = true;
        reasons.push(de ? "Budgetvergleich nicht verfügbar." : "Budget comparison unavailable.");
      } else if (c.requireKnownBudget && comparesPrice && (r.maxBudgetCents === null || !r.budgetPeriod)) {
        reasons.push(noBudgetCopy[locale]);
        budgetMissing = true;
        unknown = true;
      }
      const fit = Math.min(unknown || districtReason ? 99 : 100, personFit(dateShare, priceShare));
      const match = { request: r, reasons, fit, ...(budgetMissing ? { rank: noBudgetRank(dateShare) } : {}), ...(unknown ? { unknown } : {}), ...(homeIncomplete || costsMissing ? { homeIncomplete: true } : {}) };
      if (!best || match.fit > best.fit) best = match;
      if (!reasons.length && fit === 100) break;
    }
    if (best) (best.reasons.length === 0 ? exact : near).push(best);
  }
  return { exact, near };
}

/**
 * A freshly posted home as a host's search: its place, its first free
 * stretch, its size and type, and its first quoted rate.
 */
export function criteriaForListing(l: {
  city?: string; neighbourhood?: string | null;
  lat: number; lng: number; currency: string; maxGuests: number | null; roomType: "whole_flat" | "shared";
  openEndedStartDay?: number | null;
  flexibleDays?: number[];
  blocks: { startDay: number; endDay: number }[];
  fixedStayPrice?: FixedStayPrice | null;
  propertyDetails?: PropertyDetails | null;
  priceNightCents: number | null; priceWeekCents: number | null; priceMonthCents: number | null;
} & AccommodationCapabilities & AccommodationCosts & { minNights?: number | null; maxNights?: number | null }): PeopleCriteria {
  const first = [...l.blocks].sort((a, b) => a.startDay - b.startDay)[0];
  const rate: [PricePeriod, number] | undefined =
    l.priceNightCents !== null ? ["night", l.priceNightCents]
    : l.priceWeekCents !== null ? ["week", l.priceWeekCents]
    : l.priceMonthCents !== null ? ["month", l.priceMonthCents] : undefined;
  return {
    availability: l.blocks,
    asOfDay: todayInBerlin(),
    ...(l.city ? { district: { city: l.city, neighbourhood: l.neighbourhood } } : {}),
    openEndedStartDay: l.openEndedStartDay,
    flexibleDays: l.flexibleDays,
    minNights: l.minNights, maxNights: l.maxNights,
    ...(l.fixedStayPrice ? { fixedStayPrice: l.fixedStayPrice } : {}),
    checkIn: first ? first.startDay : null,
    checkOut: first ? first.endDay : null,
    guests: l.maxGuests,
    near: { lat: l.lat, lng: l.lng },
    ...(l.swapOnly ? { swapOnly: true } : { requireKnownBudget: true, prices: l }),
    priceCents: rate ? rate[1] : null,
    pricePeriod: rate ? rate[0] : null,
    currency: l.currency,
    roomType: l.roomType,
    ...(l.propertyDetails !== undefined ? { amenities: l.propertyDetails?.amenities ?? [] } : {}),
    ...(l.anmeldung !== undefined || l.petsAllowed !== undefined || l.flintaOnly !== undefined
      ? { capabilities: { anmeldung: l.anmeldung, petsAllowed: l.petsAllowed, flintaOnly: l.flintaOnly } }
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
      || (s.near !== null && withinRadius(s.near, { lat: r.cityLat, lng: r.cityLng }, SEARCH_RADIUS_M));
    return sameCity && requestPeriods(r).some(({ startDay, endDay }) => startDay < s.checkOut && s.checkIn < endDay);
  }) ?? null;
}

/**
 * A person's fit, as on the homes side (fit-meter.ts): the share of their
 * nights you can host, times their budget as a share of your price. Only
 * a person with nothing off reads 100%.
 */
export function personFit(dateShare: number, priceShare = 1): number {
  const share = dateShare * priceShare;
  return share >= 1 ? 100 : Math.max(0, Math.min(99, Math.round(share * 100)));
}

/**
 * A person who gave no budget might well pay the price, so they come right
 * after a budget 10% short of it and before anyone further below.
 */
function noBudgetRank(dateShare: number): number {
  return personFit(dateShare, 0.9) - 0.5;
}

/** Best fit first; equal fits keep their order (newest first). */
export function byFit<M extends { fit: number; rank?: number }>(matches: M[]): M[] {
  return matches.map((m, i) => [m, i] as const)
    .sort((a, b) => (b[0].rank ?? b[0].fit) - (a[0].rank ?? a[0].fit) || a[1] - b[1]).map(([m]) => m);
}
