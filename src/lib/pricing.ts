/**
 * Prices.
 *
 * A host may quote any combination of nightly, weekly and monthly rates —
 * short lets are commonly priced that way, cheaper per night the longer you
 * stay. At least one must be set.
 *
 * Two derived numbers matter:
 *   - `pricePerNightCents`, the cheapest rate normalised to one night, stored
 *     on the listing so budget filters are a single indexed comparison.
 *   - the best-value quote for a specific stay, computed at display time.
 */

import { formatMoney } from "./currency";
import { rentalDateRange, formatRange } from "./dates";

export { formatMoney };

export type PricePeriod = "night" | "week" | "month";

/**
 * Nights per period, for rough per-night comparisons (cheapest rate, SQL
 * filter). Pricing a real stay counts calendar months instead: see splitStay.
 */
export const NIGHTS_IN: Record<PricePeriod, number> = { night: 1, week: 7, month: 30 };

export type BudgetPeriod = PricePeriod | "total";

export function totalBudgetForStay(
  terms: { maxBudgetCents: number | null; budgetPeriod: BudgetPeriod | null;
    budgetStartDay?: number | null; budgetEndDay?: number | null },
  stay: StaySpan,
): number | undefined {
  return terms.budgetPeriod === "total" && terms.budgetStartDay === stay.checkIn &&
    terms.budgetEndDay === stay.checkOut ? terms.maxBudgetCents ?? undefined : undefined;
}

export type FixedStayPrice = { cents: number; startDay: number; endDay: number };
export function readFixedStayPrice(row: {
  fixedStayCents: number | null;
  fixedStayStartDay: number | null;
  fixedStayEndDay: number | null;
}): FixedStayPrice | null {
  const { fixedStayCents: cents, fixedStayStartDay: startDay, fixedStayEndDay: endDay } = row;
  return cents === null || startDay === null || endDay === null ? null : { cents, startDay, endDay };
}


export interface Prices {
  fixedStayPrice?: FixedStayPrice | null;
  priceNightCents: number | null;
  priceWeekCents: number | null;
  priceMonthCents: number | null;
}

/** Every rate the host quoted, as (period, cents) pairs. */
export function quotedRates(p: Prices): [PricePeriod, number][] {
  const out: [PricePeriod, number][] = [];
  if (p.priceNightCents !== null) out.push(["night", p.priceNightCents]);
  if (p.priceWeekCents !== null) out.push(["week", p.priceWeekCents]);
  if (p.priceMonthCents !== null) out.push(["month", p.priceMonthCents]);
  return out;
}

/**
 * The cheapest quoted rate expressed per night.
 *
 * Used for filtering and sorting, so a listing offering €800/month is
 * comparable with one offering €40/night. Returns 0 if nothing is quoted,
 * which the schema forbids anyway.
 */
export function cheapestPerNightCents(p: Prices): number {
  if (p.fixedStayPrice) {
    const { cents, startDay, endDay } = p.fixedStayPrice;
    return Math.round(cents / (endDay - startDay));
  }
  const rates = quotedRates(p).map(([period, cents]) => cents / NIGHTS_IN[period]);
  return rates.length === 0 ? 0 : Math.min(...rates);
}

export interface StayQuote {
  /** The period whose rate gives the best value for this stay. */
  period: PricePeriod;
  /** The host's headline figure for that period. */
  rateCents: number;
  /** Estimated total for the whole stay. */
  totalCents: number;
  /** That total divided by the number of nights. */
  perNightCents: number;
}

/** A stay as check-in and check-out day numbers (see dates.ts). */
export interface StaySpan { checkIn: number; checkOut: number }

/** Average month, only where a stay has no dates. */
const AVERAGE_MONTH_NIGHTS = 30.4375;

/** The same day of the month, n months later (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(day: number, n: number): number {
  // Plain day arithmetic: searches call this thousands of times.
  const date = new Date(day * 86_400_000);
  const year = date.getUTCFullYear(), month = date.getUTCMonth() + n;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return Date.UTC(year, month, Math.min(date.getUTCDate(), daysInMonth)) / 86_400_000;
}

export interface StaySplit {
  nights: number;
  /** Whole months in the stay. */
  months: number;
  /** Nights left over after them (fewer than 28). */
  restNights: number;
  /** How long the month those left-over nights fall in is, for pro-rating. */
  restMonthNights: number;
}

/**
 * A stay in months and left-over nights. A month runs from a day to the same
 * day a month later, so it is 28 to 31 nights depending on the month
 * (1 Feb → 1 Mar is 28, 1 Mar → 1 Apr is 31). Any left-over stretch of 28+
 * nights counts as one more month, so 15 Feb → 15 Mar (28 nights) and
 * 20 Jan → 17 Feb (28 nights, across two months) are both one month.
 * Without dates, a stay of 28m to 31m nights is m months.
 */
export function splitStay(stay: number | StaySpan): StaySplit {
  if (typeof stay !== "number") {
    const nights = stay.checkOut - stay.checkIn;
    let months = 0;
    while (addMonths(stay.checkIn, months + 1) <= stay.checkOut) months++;
    const restStart = addMonths(stay.checkIn, months);
    let restNights = stay.checkOut - restStart;
    const restMonthNights = addMonths(stay.checkIn, months + 1) - restStart;
    if (restNights >= 28) { months++; restNights = 0; }
    return { nights, months, restNights, restMonthNights };
  }
  const nights = stay;
  for (let m = Math.floor(nights / 28); m >= 1 && 28 * m <= nights; m--) {
    if (nights <= 31 * m) return { nights, months: m, restNights: 0, restMonthNights: 30 };
  }
  const months = Math.floor(nights / AVERAGE_MONTH_NIGHTS);
  const restNights = Math.max(0, nights - Math.round(months * AVERAGE_MONTH_NIGHTS));
  return { nights, months, restNights, restMonthNights: 30 };
}

/** Cheapest way to pay for `nights` with nightly and/or weekly rates. */
function shortStayCost(p: Prices, nights: number): { totalCents: number; period: PricePeriod } | null {
  if (nights === 0) return { totalCents: 0, period: "night" };
  const options: { totalCents: number; period: PricePeriod }[] = [];
  const night = p.priceNightCents, week = p.priceWeekCents;
  if (night !== null) options.push({ totalCents: night * nights, period: "night" });
  if (week !== null) options.push({ totalCents: week * Math.ceil(nights / 7), period: "week" });
  if (week !== null && night !== null && nights >= 7) {
    options.push({ totalCents: week * Math.floor(nights / 7) + night * (nights % 7), period: "week" });
  }
  return options.reduce<{ totalCents: number; period: PricePeriod } | null>(
    (best, o) => (!best || o.totalCents < best.totalCents ? o : best), null);
}

/**
 * The best-value way to price a specific stay, as hosts actually bill:
 * whole calendar months (see splitStay), then the left-over nights as a share
 * of their month, or by the week and/or night if that is cheaper. A 9-night
 * stay on a weekly-only rate costs two weeks; 5 nights at a monthly-only
 * place cost a month, because there is no full month to add them to. Pass the dates where known; a bare
 * number of nights uses 28 to 31 nights a month.
 */
export function quoteForStay(p: Prices, stay: number | StaySpan): StayQuote | null {
  const split = splitStay(stay);
  const nights = split.nights;
  if (nights < 1) return null;

  const options: { totalCents: number; period: PricePeriod }[] = [];
  const short = shortStayCost(p, nights);
  if (short && (p.priceNightCents !== null || p.priceWeekCents !== null)) options.push(short);
  const month = p.priceMonthCents;
  if (month !== null) {
    const rest = split.restNights;
    const share = split.months > 0 ? rest / split.restMonthNights : rest > 0 ? 1 : 0;
    options.push({ totalCents: month * (split.months + share), period: "month" });
    const restCost = shortStayCost(p, rest);
    if (split.months > 0 && rest > 0 && restCost && (p.priceNightCents !== null || p.priceWeekCents !== null)) {
      options.push({ totalCents: month * split.months + restCost.totalCents, period: "month" });
    }
  }
  const best = options.reduce<{ totalCents: number; period: PricePeriod } | null>(
    (b, o) => (!b || o.totalCents < b.totalCents ? o : b), null);
  if (!best) return null;
  const rateCents = best.period === "night" ? p.priceNightCents! : best.period === "week" ? p.priceWeekCents! : month!;
  return { period: best.period, rateCents, totalCents: best.totalCents, perNightCents: Math.round(best.totalCents / nights) };
}

const PERIOD_LABEL: Record<PricePeriod, string> = {
  night: "night",
  week: "week",
  month: "month",
};

export function formatRate(cents: number, period: BudgetPeriod, currency: string, locale: "en" | "de" = "en", exact = false): string {
  if (period === "total") return `${formatMoney(cents, currency, true, locale)} ${locale === "de" ? "insgesamt" : "total"}`;
  const unit = locale === "de" ? { night: "Nacht", week: "Woche", month: "Monat" }[period] : PERIOD_LABEL[period];
  return `${formatMoney(cents, currency, exact, locale)} / ${unit}`;
}

export function formatFixedStayPrice(price: FixedStayPrice, currency: string, locale: "en" | "de" = "en"): string {
  const dates = locale === "de" ? rentalDateRange(price.startDay, price.endDay, locale) : formatRange(price.startDay, price.endDay);
  return `${formatRate(price.cents, "total", currency, locale)} · ${dates}`;
}

export function acceptsFixedStay(price: FixedStayPrice | null | undefined, stay: StaySpan): boolean {
  return !price || (price.startDay === stay.checkIn && price.endDay === stay.checkOut);
}

/** "€40 / night · €250 / week" — every rate the host quoted. */
export function formatAllRates(p: Prices, currency: string, locale: "en" | "de" = "en"): string {
  if (p.fixedStayPrice) return formatFixedStayPrice(p.fixedStayPrice, currency, locale);
  return quotedRates(p).map(([period, cents]) => formatRate(cents, period, currency, locale)).join(" · ");
}

/* ---------------------------------------------------------------- budgets */

export const PRICE_PERIODS: PricePeriod[] = ["night", "week", "month"];

export function isPricePeriod(value: unknown): value is PricePeriod {
  return value === "night" || value === "week" || value === "month";
}

/**
 * The unit a budget is most likely thought of in, for a stay this long:
 * a month or more → per month, a week or more → per week, else per night.
 * Only a suggestion: the search form lets people pick another.
 */
export function suggestBudgetPeriod(nights: number): PricePeriod {
  if (nights >= 28) return "month";
  if (nights >= 7) return "week";
  return "night";
}

/**
 * How many budget periods a stay is: nights, nights ÷ 7, or calendar months
 * (splitStay) with left-over nights as a share of their month.
 */
export function periodsInStay(period: PricePeriod, stay: number | StaySpan): number {
  const split = splitStay(stay);
  if (period === "night") return split.nights;
  if (period === "week") return split.nights / 7;
  return split.months + split.restNights / split.restMonthNights;
}

/**
 * A budget for one period, as a nightly amount for this stay: €1,000/month
 * is €1,000 ÷ 28 a night for February, ÷ 31 for March. Without a stay, a
 * month is taken as 30 nights.
 */
export function budgetPerNight(cents: number, period: PricePeriod, stay?: number | StaySpan): number {
  if (!stay) return cents / NIGHTS_IN[period];
  const nights = splitStay(stay).nights;
  if (nights < 1) return cents / NIGHTS_IN[period];
  return (cents * periodsInStay(period, stay)) / nights;
}

/** A home at exactly the budget fits: sharing out a month leaves differences far below a cent. */
export function withinBudget(cents: number, limitCents: number): boolean {
  return cents <= limitCents + 0.001;
}

/** Nights one budget period stands for in this stay (for "€X/month over"). */
export function nightsPerPeriod(period: PricePeriod, stay: number | StaySpan): number {
  const nights = splitStay(stay).nights;
  const periods = periodsInStay(period, stay);
  return periods > 0 ? nights / periods : NIGHTS_IN[period];
}

/**
 * What a listing costs per night for this stay, as it would be billed
 * (quoteForStay, best value). This, not the cheapest rate,
 * is what a budget is compared with: a place quoting only €900/month isn't
 * within a €40/night budget for a 5-night stay.
 */
export function stayPricePerNight(p: Prices, stay: number | StaySpan): number {
  const quote = quoteForStay(p, stay);
  const nights = typeof stay === "number" ? stay : stay.checkOut - stay.checkIn;
  return quote ? quote.totalCents / nights : cheapestPerNightCents(p);
}
