import { explainShortfall, isExactMatch, scoreNearMiss, type Block } from "./matching";
import { fitPercent } from "./fit-meter";
import { budgetPerNight, isPricePeriod, nightsPerPeriod, stayPricePerNight, type Prices, type PricePeriod } from "./pricing";
import { matchPeople, type PeopleCriteria } from "./people-search";
import { toDayNumber } from "./dates";

/** How well one post fits the viewer's search or home: a percent and what doesn't fit. */
export interface DetailFit { percent: number; reasons: string[] }

/** What a seeker wants, for comparing with one home. */
export interface SeekerWants {
  checkIn: number; checkOut: number; guests: number;
  /** Budget for one `budgetPeriod`, in the home's currency; null for any. */
  budgetCents: number | null; budgetPeriod: PricePeriod;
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
  const budget = Number(p.get("maxPrice"));
  const unit = p.get("budgetUnit");
  return {
    checkIn, checkOut,
    guests: Number.isInteger(guests) && guests >= 1 ? guests : 1,
    budgetCents: budget > 0 ? Math.round(budget * 100) : null,
    budgetPeriod: isPricePeriod(unit) ? unit : "night",
  };
}

/**
 * How well a home fits a seeker, the same way the results rank it: 100% for
 * an exact match, else the near-miss meter with its reasons. Null when the
 * home is nowhere near (no free dates around the stay).
 */
export function homeFit(home: Prices & {
  blocks: Block[]; minNights: number | null; maxNights: number | null; maxGuests: number; currency: string;
}, w: SeekerWants): DetailFit | null {
  const stay = { checkIn: w.checkIn, checkOut: w.checkOut };
  const host = {
    blocks: home.blocks, minNights: home.minNights, maxNights: home.maxNights, maxGuests: home.maxGuests,
    pricePerNightCents: stayPricePerNight(home, stay),
  };
  const criteria = {
    stay, guests: w.guests,
    maxPricePerNightCents: w.budgetCents === null ? null : budgetPerNight(w.budgetCents, w.budgetPeriod, stay),
    budgetPeriod: w.budgetPeriod, budgetPeriodNights: nightsPerPeriod(w.budgetPeriod, stay),
  };
  if (isExactMatch(host, criteria)) return { percent: 100, reasons: [] };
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
  return m ? { percent: m.fit, reasons: m.reasons } : null;
}

/** A seeker's own search post as what they want, if it's for this city. */
export function wantsFromRequest(r: {
  city: string; checkIn: number; checkOut: number; guests: number;
  maxBudgetCents: number | null; budgetPeriod: PricePeriod | null; currency: string;
}, home: { city: string; currency: string }): SeekerWants | null {
  if (r.city.trim().toLowerCase() !== home.city.trim().toLowerCase()) return null;
  const budget = r.maxBudgetCents !== null && r.budgetPeriod && r.currency === home.currency;
  return {
    checkIn: r.checkIn, checkOut: r.checkOut, guests: r.guests,
    budgetCents: budget ? r.maxBudgetCents : null, budgetPeriod: budget ? r.budgetPeriod! : "night",
  };
}
