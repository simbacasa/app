import { selectedDistricts } from "./noticeboard-search";
import { matchConfirmationReasons } from "./match-certainty";
import { SEARCH_RADIUS_M } from "./requests";
import { withinRadius } from "./search-distance";
import { neighbourhoodFit, neighbourhoodFitReason } from "./neighbourhood-fit";
import { availabilityThrough, formatOpenEnded, openEndedBudget } from "./open-ended-availability";
import { accommodationQuote, unknownRecurringCostCopy, type AccommodationCosts } from "./accommodation-cost";
import { convertIndicative, type RateSnapshot } from "./exchange-rates";
import { todayInBerlin } from "./dates";
import type { PropertyDetails } from "./property-details";
import { matchesHomePreferences, meetsAccommodationRequirements, readHomePreferences, readHomeTypes, type AccommodationCapabilities, type AccommodationRequirements, type HomePreferences, type HomeType, type Amenity } from "./explore-filters";
import { flexibleStays, formatFlexibleDuration, type FlexibleDuration } from "./flexible-search";
import { requestPeriods } from "./request-periods";
import { bestOverlappingBlock, countFlexibleNights, explainShortfall, isExactMatch, scoreNearMiss, type Block } from "./matching";
import { fitPercent } from "./fit-meter";
import { acceptsFixedStay, budgetPerNight, isPricePeriod, nightsPerPeriod, totalBudgetForStay, stayPricePerNight, type Prices, type BudgetPeriod } from "./pricing";
import { matchPeople, type PeopleCriteria } from "./people-search";
import { formatRange, toDayNumber } from "./dates";

/** How well one post fits the viewer's search or home: a percent and what doesn't fit. */
export interface DetailFit { percent: number; reasons: string[]; unknown?: boolean; /** The host's own post leaves something out, which they can add. */ homeIncomplete?: boolean; budgetReason?: string; stay?: { checkIn: number; checkOut: number; totalCents?: number; aboveBudget?: boolean } }

/** What a seeker wants, for comparing with one home. */
export interface SeekerWants {
  checkIn: number; checkOut: number; guests: number | null;
  /** Budget for one `budgetPeriod`, in the home's currency; null for any. */
  budgetCents: number | null; budgetPeriod: BudgetPeriod;
  budgetCurrencyUnknown?: boolean;
  budgetCurrency?: string;
  roomType?: "whole_flat" | "shared" | "either";
  requirements?: AccommodationRequirements;
  roomTypes?: HomeType[];
  preferences?: HomePreferences;
  totalBudgetNeedsReview?: boolean;
  flexibleSearch?: boolean;
  preferredNeighbourhoods?: string[];
  browsingCriteria?: boolean;
  /** They ask for swaps or offer one, so a home that is only there as a swap can fit. */
  swaps?: boolean;
}

/** A search's dates, people and budget from a /search?… link; null if it has no dates. */
export function wantsFromSearchUrl(url: string | null): SeekerWants | null {
  if (!url || !url.startsWith("/search?")) return null;
  const p = new URLSearchParams(url.slice("/search?".length));
  let checkIn: number, checkOut: number;
  try {
    checkIn = toDayNumber(p.get("checkIn") ?? "");
    checkOut = toDayNumber(p.get("checkOut") ?? "");
  } catch { return null; }
  if (!(checkOut > checkIn)) return null;
  const guests = Number(p.get("guests"));
  const rawBudget = p.get("maxPrice");
  const budget = rawBudget === null || rawBudget.trim() === "" ? NaN : Number(rawBudget);
  const unit = p.get("budgetUnit");
  return {
    checkIn, checkOut,
    guests: Number.isInteger(guests) && guests >= 1 ? guests : null,
    budgetCents: Number.isFinite(budget) && budget >= 0 ? Math.round(budget * 100) : null,
    budgetCurrency: /^[A-Z]{3}$/.test(p.get("budgetCurrency") ?? "") ? p.get("budgetCurrency")! : undefined,
    ...(p.get("flexible") === "1" ? { flexibleSearch: true } : {}),
    preferredNeighbourhoods: selectedDistricts(p.get("preferredNeighbourhoods")),
    // The search they came from already decided whether to show such a home.
    swaps: true,
    browsingCriteria: p.get("criteria") === "browse",
    budgetPeriod: unit === "total" || isPricePeriod(unit) ? unit : "night",
    roomTypes: readHomeTypes(p.get("roomType")),
    preferences: readHomePreferences(Object.fromEntries(p)),
    requirements: { needsAnmeldung: p.get("anmeldung") === "1", withPets: p.get("pets") === "1", flintaOnly: p.get("flintaOnly") === "1" },
  };
}

/**
 * How well a home fits a seeker, the same way the results rank it: 100% for
 * an exact match, else the near-miss meter with its reasons. Null when the
 * home is nowhere near (no free dates around the stay).
 */
export function homeFit(home: Prices & {
  propertyDetails?: PropertyDetails | null; utilitiesIncluded?: boolean | null;
  openEndedStartDay?: number | null;
  flexibleDays?: number[]; tentativeDays?: number[];
  city?: string; neighbourhood?: string | null; blocks: Block[]; minNights: number | null; maxNights: number | null; maxGuests: number | null; currency: string; roomType?: "whole_flat" | "shared";
} & AccommodationCapabilities & AccommodationCosts, wants: SeekerWants, locale: "en" | "de" = "en"): DetailFit | null {
  if (home.swapOnly && !wants.swaps) return null;
  // A swap has no rent to hold against a budget.
  const w = home.swapOnly ? { ...wants, budgetCents: null, budgetCurrencyUnknown: false, totalBudgetNeedsReview: false } : wants;
  const nights = w.checkOut - w.checkIn;
  if (nights <= 0 || (home.maxGuests !== null && w.guests !== null && home.maxGuests < w.guests) || (home.minNights !== null && nights < home.minNights) ||
    (home.maxNights !== null && nights > home.maxNights)) return null;
  if (w.roomType && w.roomType !== "either" && home.roomType !== w.roomType) return null;
  if (w.roomTypes?.length && (!home.roomType || !w.roomTypes.includes(home.roomType))) return null;
  if (w.preferences && !matchesHomePreferences({
    propertyDetails: home.propertyDetails ?? null, utilitiesIncluded: home.utilitiesIncluded ?? null,
  }, w.preferences)) return null;
  if (w.requirements && !meetsAccommodationRequirements(home, w.requirements)) return null;
  const district = neighbourhoodFit(w.preferredNeighbourhoods, home.neighbourhood, home.city ?? "");
  const districtReason = neighbourhoodFitReason(district, locale);
  const stay = { checkIn: w.checkIn, checkOut: w.checkOut };
  if (!acceptsFixedStay(home.fixedStayPrice, stay)) return null;
  const cost = accommodationQuote(home, stay);
  const quotedTotal = cost?.totalCents;
  const host = {
    blocks: availabilityThrough(home.blocks, home.openEndedStartDay, w.checkOut), minNights: home.minNights, maxNights: home.maxNights, maxGuests: home.maxGuests,
    pricePerNightCents: quotedTotal === undefined ? stayPricePerNight(home, stay) : quotedTotal / nights,
  };
  const criteria = {
    stay, guests: w.guests,
    maxPricePerNightCents: w.budgetCents === null ? null : w.budgetPeriod === "total"
      ? w.budgetCents / (stay.checkOut - stay.checkIn) : budgetPerNight(w.budgetCents, w.budgetPeriod, stay),
    budgetPeriod: w.budgetPeriod,
    budgetPeriodNights: w.budgetPeriod === "total" ? nights : nightsPerPeriod(w.budgetPeriod, stay),
  };
  const available = bestOverlappingBlock(host.blocks, stay);
  const overlap = available && available.startDay < stay.checkOut && available.endDay > stay.checkIn ? { checkIn: Math.max(available.startDay, stay.checkIn), checkOut: Math.min(available.endDay, stay.checkOut) } : undefined;
  const fullPeriod = overlap?.checkIn === stay.checkIn && overlap.checkOut === stay.checkOut;
  const overlapNights = overlap ? overlap.checkOut - overlap.checkIn : 0;
  const overlapCost = overlap && overlapNights >= (home.minNights ?? 0)
    && (home.maxNights === null || overlapNights <= home.maxNights)
    ? fullPeriod ? cost : accommodationQuote(home, overlap)
    : null;
  const comparable = fullPeriod && overlapCost?.complete && !w.budgetCurrencyUnknown && !w.totalBudgetNeedsReview
    && (!w.budgetCurrency || w.budgetCurrency === home.currency) && criteria.maxPricePerNightCents !== null;
  const matchedStay = overlap ? {
    ...overlap,
    totalCents: overlapCost?.complete ? overlapCost.totalCents : undefined,
    aboveBudget: Boolean(comparable && overlapCost && criteria.maxPricePerNightCents !== null
      && overlapCost.totalCents / nights > criteria.maxPricePerNightCents),
  } : undefined;
  if (isExactMatch(host, criteria)) {
    const confirmation = matchConfirmationReasons(countFlexibleNights(home.flexibleDays ?? home.tentativeDays ?? [], stay),
      home.maxGuests === null && w.guests !== null, locale);
    if (w.budgetCurrencyUnknown) {
      confirmation.push(locale === "de" ? "Das Budget kann ohne aktuellen Wechselkurs nicht verglichen werden." : "A current exchange rate is needed to compare the rent and budget.");
    } else if (w.totalBudgetNeedsReview) {
      confirmation.push(locale === "de" ? "Das Gesamtbudget wurde für andere Daten angegeben." : "Your total budget was set for different dates.");
    } else if (w.budgetCents !== null) {
      if (!cost) confirmation.push(locale === "de" ? "Mietpreis für diesen Zeitraum unbekannt." : "A rent quote is needed to compare this stay.");
      else if (!cost.complete) confirmation.push(unknownRecurringCostCopy[locale]);
    }
    const unknown = district === "unknown" || confirmation.length > 0;
    if (districtReason) confirmation.push(districtReason);
    return confirmation.length ? { percent: 99, unknown, reasons: confirmation, stay: matchedStay } : { percent: 100, reasons: [], stay: matchedStay };
  }
  const near = scoreNearMiss(host, criteria);
  if (!near) return null;
  const confirmation = matchConfirmationReasons(countFlexibleNights(home.flexibleDays ?? home.tentativeDays ?? [], stay),
    home.maxGuests === null && w.guests !== null, locale);
  const reasons = [...near.shortfalls.map(s => explainShortfall(s, home.currency, locale)), ...confirmation];
  if (districtReason) reasons.push(districtReason);
  if (w.budgetCents !== null && cost && !cost.complete) reasons.push(unknownRecurringCostCopy[locale]);
  const budgetShortfall = near.shortfalls.find(shortfall => shortfall.kind === "overBudget");
  const budgetReason = budgetShortfall ? explainShortfall(budgetShortfall, home.currency, locale) : undefined;
  return { percent: fitPercent(near), reasons, stay: matchedStay, budgetReason, ...(confirmation.length || district === "unknown" ? { unknown: true } : {}) };
}

/** How well a person looking fits a host's home or filters; null when they don't come close. */
export function personDetailFit<R extends Parameters<typeof matchPeople>[0][number]>(
  request: R, c: PeopleCriteria, locale: "en" | "de" = "en",
): DetailFit | null {
  const { exact, near } = matchPeople([request], c, locale);
  const m = exact[0] ?? near[0];
  return m ? { percent: m.fit, reasons: m.reasons, unknown: m.unknown, ...(m.homeIncomplete ? { homeIncomplete: true } : {}) } : null;
}

function withinSearchArea(
  request: { city: string; cityLat?: number; cityLng?: number },
  home: { city: string; lat?: number; lng?: number },
) {
  if (request.cityLat !== undefined && request.cityLng !== undefined && (home.lat == null || home.lng == null)) return false;
  if (request.cityLat !== undefined && request.cityLng !== undefined && home.lat !== undefined && home.lng !== undefined) {
    return withinRadius({ lat: request.cityLat, lng: request.cityLng }, { lat: home.lat, lng: home.lng }, SEARCH_RADIUS_M);
  }
  return request.city.trim().toLowerCase() === home.city.trim().toLowerCase();
}

/** A seeker's own search post as what they want, if it's for this city. */
export function wantsFromRequest(r: {
  city: string; checkIn: number; checkOut: number | null; guests: number; openEndedMinimumNights?: number | null; datesFlexible?: boolean;
  flexibleDuration?: FlexibleDuration | null;
  requestedPeriods?: { startDay: number; endDay: number }[] | null;
  maxBudgetCents: number | null; budgetPeriod: BudgetPeriod | null; currency: string;
  roomType?: SeekerWants["roomType"];
  cityLat?: number; cityLng?: number; preferredAmenities?: Amenity[];
  budgetStartDay?: number | null; budgetEndDay?: number | null; swapListingId?: number | null;
} & AccommodationRequirements, home: { city: string; currency: string; lat?: number; lng?: number }, rates: RateSnapshot | null = null): SeekerWants | null {
  if (!withinSearchArea(r, home)) return null;
  if (r.checkOut === null) return null;
  const budget = r.maxBudgetCents !== null && r.budgetPeriod;
  const total = r.flexibleDuration ? r.maxBudgetCents ?? undefined : totalBudgetForStay(r, { checkIn: r.checkIn, checkOut: r.checkOut });
  const originalBudget = r.budgetPeriod === "total" ? total : budget ? r.maxBudgetCents : null;
  const converted = originalBudget == null ? originalBudget
    : convertIndicative(originalBudget, r.currency, home.currency, rates, todayInBerlin());
  return {
    checkIn: r.checkIn, checkOut: r.checkOut, guests: r.guests, swaps: r.swapListingId != null,
    roomType: r.roomType, requirements: r,
    preferences: { furnished: false, utilities: false, amenities: r.preferredAmenities ?? [] },
    budgetCents: converted ?? null,
    budgetCurrency: r.currency,
    budgetCurrencyUnknown: originalBudget != null && converted === undefined,
    budgetPeriod: budget ? r.budgetPeriod! : "night",
    ...(r.flexibleDuration ? { flexibleSearch: true } : {}),
    totalBudgetNeedsReview: r.budgetPeriod === "total" && total === undefined,
  };
}

/** "Compared with your Berlin search, 1 Jan to 20 Jan 2027": which of your posts a meter compares with. */
export function searchLabel(r: { city: string; checkIn: number; checkOut: number }, locale: "en" | "de" = "en"): string {
  const dates = formatRange(r.checkIn, r.checkOut, locale);
  return locale === "de" ? `Verglichen mit deiner Suche in ${r.city}, ${dates}` : `Compared with your ${r.city} search, ${dates}`;
}
export function homeLabel(h: { title: string }, locale: "en" | "de" = "en"): string {
  return locale === "de" ? `Verglichen mit deinem Zuhause: ${h.title}` : `Compared with your home: ${h.title}`;
}

/** The best fit of a home with any of the member's search posts (same city only), and which. */
export function bestHomeFit<R extends Parameters<typeof wantsFromRequest>[0]>(
  home: Parameters<typeof homeFit>[0] & { city: string; country?: string; lat?: number; lng?: number; area?: string; address?: string; neighbourhood?: string | null },
  own: (R & { country?: string; areas?: string[] })[], locale: "en" | "de" = "en", rates: RateSnapshot | null = null,
): { fit: DetailFit; label: string } | null {
  let best: { fit: DetailFit; label: string } | null = null;
  for (const r of own) {
    if (!withinSearchArea(r, home) || (home.swapOnly && r.swapListingId == null)) continue;
    const districtFit = neighbourhoodFit(r.areas, home.neighbourhood, home.city);
    const districtReason = neighbourhoodFitReason(districtFit, locale);
    if (r.checkOut === null) {
      if (r.roomType && r.roomType !== "either" && r.roomType !== home.roomType ||
        home.maxGuests !== null && home.maxGuests < r.guests ||
        !meetsAccommodationRequirements(home, r) ||
        r.preferredAmenities?.some(key => !home.propertyDetails?.amenities.includes(key))) continue;
      const start = Math.max(r.checkIn, todayInBerlin());
      const minimum = Math.max(r.openEndedMinimumNights ?? 1, home.minNights ?? 1);
      if (home.maxNights !== null && home.maxNights < minimum) continue;
      const canArrive = home.openEndedStartDay != null
        ? r.datesFlexible || home.openEndedStartDay <= start
        : home.blocks.some(block => {
          const arrival = r.datesFlexible ? Math.max(start, block.startDay) : start;
          return block.startDay <= arrival && block.endDay - arrival >= minimum;
        });
      if (!canArrive) continue;
      const { fit: budget, share } = openEndedBudget(home, r, home.currency, rates);
      const reasons = [home.openEndedStartDay == null
        ? "This home could cover the minimum stay. The offer has a fixed end date."
        : "The dates could work. Agree the length of the stay with the host."];
      reasons.push(...matchConfirmationReasons(0, home.maxGuests === null, locale));
      if (districtReason) reasons.push(districtReason);
      if (budget === "over") reasons.push("The price is above your budget.");
      if (budget === "unknown" && r.maxBudgetCents !== null) reasons.push("We couldn’t fully compare the price with your budget.");
      const fit = { percent: Math.min(99, Math.floor(share * 100)), unknown: budget !== "over", reasons };
      if (!best || fit.percent > best.fit.percent) best = { fit, label: `${locale === "de" ? `Verglichen mit deiner Suche in ${r.city}` : `Compared with your ${r.city} search`}, ${formatOpenEnded(start, r.openEndedMinimumNights, locale)}` };
      continue;
    }
    const requested = requestPeriods(r);
    const periods = r.flexibleDuration && requested[0]
      ? flexibleStays({ startDay: Math.max(requested[0].startDay, todayInBerlin()), endDay: requested[0].endDay },
        r.flexibleDuration, availabilityThrough(home.blocks, home.openEndedStartDay, requested[0].endDay), { ...home, tentativeDays: home.flexibleDays ?? home.tentativeDays })
      : requested;
    for (const { startDay, endDay } of periods) {
      const period = { ...r, checkIn: Math.max(startDay, todayInBerlin()), checkOut: endDay };
      const w = wantsFromRequest(period, home, rates);
      const f = w ? homeFit(home, w, locale) : null;
      if (f && districtReason) {
        f.percent = Math.min(f.percent, 99);
        if (districtFit === "unknown") f.unknown = true;
        f.reasons.push(districtReason);
      }
      if (f && (!best || f.percent > best.fit.percent)) best = { fit: f,
        label: searchLabel(r.flexibleDuration ? { ...r, checkOut: r.checkOut } : period, locale) + (r.flexibleDuration ? ` · ${formatFlexibleDuration(r.flexibleDuration, locale)}` : "") };
      if (f?.percent === 100) break;
    }
  }
  return best;
}

/** The best fit of a person looking with any of the member's homes that are up, and which. */
export function bestPersonFit<R extends Parameters<typeof matchPeople>[0][number], H extends { title: string }>(
  request: R, homes: H[], criteria: (h: H) => PeopleCriteria, locale: "en" | "de" = "en", rates: RateSnapshot | null = null,
): { fit: DetailFit; label: string; home: H } | null {
  let best: { fit: DetailFit; label: string; home: H } | null = null;
  for (const h of homes) {
    const f = personDetailFit(request, { ...criteria(h), exchangeRates: rates }, locale);
    if (f && (!best || f.percent > best.fit.percent)) best = { fit: f, label: homeLabel(h, locale), home: h };
  }
  return best;
}
