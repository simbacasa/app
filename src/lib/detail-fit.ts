import type { PropertyDetails } from "./property-details";
import { areaOf } from "./visibility";
import { matchesHomePreferences, meetsAccommodationRequirements, readHomePreferences, readHomeTypes, type AccommodationCapabilities, type AccommodationRequirements, type HomePreferences, type HomeType } from "./explore-filters";
import { requestPeriods } from "./request-periods";
import { explainShortfall, isExactMatch, scoreNearMiss, type Block } from "./matching";
import { fitPercent } from "./fit-meter";
import { acceptsFixedStay, budgetPerNight, isPricePeriod, nightsPerPeriod, totalBudgetForStay, quoteForStay, stayPricePerNight, type Prices, type BudgetPeriod } from "./pricing";
import { matchPeople, type PeopleCriteria } from "./people-search";
import { formatRange, toDayNumber } from "./dates";

/** How well one post fits the viewer's search or home: a percent and what doesn't fit. */
export interface DetailFit { percent: number; reasons: string[]; unknown?: boolean }

/** What a seeker wants, for comparing with one home. */
export interface SeekerWants {
  checkIn: number; checkOut: number; guests: number | null;
  /** Budget for one `budgetPeriod`, in the home's currency; null for any. */
  budgetCents: number | null; budgetPeriod: BudgetPeriod;
  roomType?: "whole_flat" | "shared" | "either";
  requirements?: AccommodationRequirements;
  roomTypes?: HomeType[];
  preferences?: HomePreferences;
  totalBudgetNeedsReview?: boolean;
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
  blocks: Block[]; minNights: number | null; maxNights: number | null; maxGuests: number | null; currency: string; roomType?: "whole_flat" | "shared";
} & AccommodationCapabilities, w: SeekerWants): DetailFit | null {
  const nights = w.checkOut - w.checkIn;
  if (nights <= 0 || (home.maxGuests !== null && w.guests !== null && home.maxGuests < w.guests) || (home.minNights !== null && nights < home.minNights) ||
    (home.maxNights !== null && nights > home.maxNights)) return null;
  if (w.roomType && w.roomType !== "either" && home.roomType !== w.roomType) return null;
  if (w.roomTypes?.length && (!home.roomType || !w.roomTypes.includes(home.roomType))) return null;
  if (w.preferences && !matchesHomePreferences({
    propertyDetails: home.propertyDetails ?? null, utilitiesIncluded: home.utilitiesIncluded ?? null,
  }, w.preferences)) return null;
  if (w.requirements && !meetsAccommodationRequirements(home, w.requirements)) return null;
  const stay = { checkIn: w.checkIn, checkOut: w.checkOut };
  if (!acceptsFixedStay(home.fixedStayPrice, stay)) return null;
  const quotedTotal = w.budgetPeriod === "total" ? home.fixedStayPrice?.cents ?? quoteForStay(home, stay)?.totalCents : undefined;
  const host = {
    blocks: home.blocks, minNights: home.minNights, maxNights: home.maxNights, maxGuests: home.maxGuests,
    pricePerNightCents: quotedTotal === undefined ? stayPricePerNight(home, stay) : quotedTotal / nights,
  };
  const criteria = {
    stay, guests: w.guests,
    maxPricePerNightCents: w.budgetCents === null ? null : w.budgetPeriod === "total"
      ? w.budgetCents / (stay.checkOut - stay.checkIn) : budgetPerNight(w.budgetCents, w.budgetPeriod, stay),
    budgetPeriod: w.budgetPeriod,
    budgetPeriodNights: w.budgetPeriod === "total" ? nights : nightsPerPeriod(w.budgetPeriod, stay),
  };
  if (isExactMatch(host, criteria)) {
    if (w.totalBudgetNeedsReview) return { percent: 99, unknown: true, reasons: ["The total budget was set for different dates."] };
    return { percent: 100, reasons: [] };
  }
  const near = scoreNearMiss(host, criteria);
  if (!near) return null;
  return { percent: fitPercent(near), reasons: near.shortfalls.map((s) => explainShortfall(s, home.currency)) };
}

/** How well a person looking fits a host's home or filters; null when they don't come close. */
export function personDetailFit<R extends Parameters<typeof matchPeople>[0][number]>(
  request: R, c: PeopleCriteria,
): DetailFit | null {
  const { exact, near } = matchPeople([request], c);
  const m = exact[0] ?? near[0];
  return m ? { percent: m.fit, reasons: m.reasons, unknown: m.unknown } : null;
}

/** A seeker's own search post as what they want, if it's for this city. */
export function wantsFromRequest(r: {
  city: string; checkIn: number; checkOut: number; guests: number;
  requestedPeriods?: { startDay: number; endDay: number }[] | null;
  maxBudgetCents: number | null; budgetPeriod: BudgetPeriod | null; currency: string;
  roomType?: SeekerWants["roomType"];
  budgetStartDay?: number | null; budgetEndDay?: number | null;
} & AccommodationRequirements, home: { city: string; currency: string }): SeekerWants | null {
  if (r.city.trim().toLowerCase() !== home.city.trim().toLowerCase()) return null;
  if (r.maxBudgetCents !== null && r.currency !== home.currency) return null;
  const budget = r.maxBudgetCents !== null && r.budgetPeriod;
  const total = totalBudgetForStay(r, r);
  return {
    checkIn: r.checkIn, checkOut: r.checkOut, guests: r.guests,
    roomType: r.roomType, requirements: r,
    budgetCents: r.budgetPeriod === "total" ? total ?? null : budget ? r.maxBudgetCents : null,
    budgetPeriod: budget ? r.budgetPeriod! : "night",
    totalBudgetNeedsReview: r.budgetPeriod === "total" && total === undefined,
  };
}

/** "with your Berlin search, 1 Jan to 20 Jan 2027": which of your posts a meter compares with. */
export function searchLabel(r: { city: string; checkIn: number; checkOut: number }): string {
  return `with your ${r.city} search, ${formatRange(r.checkIn, r.checkOut)}`;
}
export function homeLabel(h: { title: string }): string {
  return `with your home: ${h.title}`;
}

/** The best fit of a home with any of the member's search posts (same city only), and which. */
export function bestHomeFit<R extends Parameters<typeof wantsFromRequest>[0]>(
  home: Parameters<typeof homeFit>[0] & { city: string; country?: string; area?: string; address?: string; neighbourhood?: string | null },
  own: (R & { country?: string; areas?: string[] })[],
): { fit: DetailFit; label: string } | null {
  let best: { fit: DetailFit; label: string } | null = null;
  for (const r of own) {
    if (r.country && home.country && r.country !== home.country) continue;
    for (const { startDay, endDay } of requestPeriods(r)) {
      const period = { ...r, checkIn: startDay, checkOut: endDay };
      const w = wantsFromRequest(period, home);
      const f = w ? homeFit(home, w) : null;
      const area = home.neighbourhood ?? home.area ?? (home.address ? areaOf(home.address, home.city) : "");
      const district = area.split(",")[0].trim();
      if (f && r.areas?.length) {
        const unknownArea = !district || district.localeCompare(home.city, undefined, { sensitivity: "base" }) === 0;
        if (unknownArea || !r.areas.some(preferred => preferred.localeCompare(district, undefined, { sensitivity: "base" }) === 0)) {
          f.percent = Math.min(f.percent, 99);
          if (unknownArea) f.unknown = true;
          f.reasons.push(unknownArea ? "The neighbourhood has not been specified." : "Outside your preferred neighbourhoods.");
        }
      }
      if (f && (!best || f.percent > best.fit.percent)) best = { fit: f, label: searchLabel(period) };
    }
  }
  return best;
}

/** The best fit of a person looking with any of the member's homes that are up, and which. */
export function bestPersonFit<R extends Parameters<typeof matchPeople>[0][number], H extends { title: string }>(
  request: R, homes: H[], criteria: (h: H) => PeopleCriteria,
): { fit: DetailFit; label: string } | null {
  let best: { fit: DetailFit; label: string } | null = null;
  for (const h of homes) {
    const f = personDetailFit(request, criteria(h));
    if (f && (!best || f.percent > best.fit.percent)) best = { fit: f, label: homeLabel(h) };
  }
  return best;
}
