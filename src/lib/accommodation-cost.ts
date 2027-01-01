import { acceptsFixedStay, formatFixedStayPrice, formatRate, NIGHTS_IN, periodsInStay, quotedRates, quoteForStay, type PricePeriod, type Prices, type StaySpan } from "./pricing";
import type { SearchCurrency } from "./exchange-rates";
import { formatMoney } from "./currency";
import { mandatoryCostDetails, readUtilityStatus, type UtilityStatus } from "./utilities";

export type RecurringMandatoryCost = { cents: number; period: PricePeriod };
export type AccommodationCosts = {
  /** Offered only as a swap, so there is no rent and nothing to pay on top. */
  swapOnly?: boolean;
  /** A swap without dates: the two sides agree them. */
  openEndedStartDay?: number | null;
  mandatoryCosts?: string | null;
  utilityStatus?: UtilityStatus | null;
  utilitiesIncluded?: boolean | null;
  oneTimeMandatoryCostCents?: number | null;
  recurringMandatoryCost?: RecurringMandatoryCost | null;
};

export const swapOnlyCopy = { en: "Swap only", de: "Nur im Tausch" };

/** One line for both, since a swap without dates has nothing else to say about them. */
export function swapOnlyText(openEndedStartDay?: number | null, locale: "en" | "de" = "en") {
  return openEndedStartDay == null ? swapOnlyCopy[locale] : `${swapOnlyCopy[locale]}, ${locale === "de" ? "Termine offen" : "dates open"}`;
}

export function recurringCostStatus(costs: AccommodationCosts) {
  if (costs.swapOnly) return "none";
  if (costs.recurringMandatoryCost) return "known";
  if (costs.oneTimeMandatoryCostCents) {
    const utilities = readUtilityStatus(costs.utilityStatus, costs.utilitiesIncluded);
    return utilities === "partly_included" || utilities === "not_included" ? "unspecified" : "known";
  }
  if (costs.mandatoryCosts?.trim()) return mandatoryCostDetails(costs.mandatoryCosts) ? "unspecified" : "none";
  const utilities = readUtilityStatus(costs.utilityStatus, costs.utilitiesIncluded);
  if (utilities === "partly_included" || utilities === "not_included") return "unspecified";
  return costs.mandatoryCosts === undefined ? "none" : "missing";
}

export function recurringCostsUnknown(costs: AccommodationCosts): boolean {
  const status = recurringCostStatus(costs);
  return status === "unspecified" || status === "missing";
}

export function advertisedRecurringRate(rentCents: number, period: PricePeriod, costs: AccommodationCosts) {
  const charge = costs.recurringMandatoryCost;
  return {
    cents: rentCents + (charge ? charge.cents * NIGHTS_IN[period] / NIGHTS_IN[charge.period] : 0),
    estimated: Boolean(charge && charge.period !== period),
  };
}

/**
 * What a home asks for one budget unit when the dates aren't known yet. Without
 * a price in that unit, its longest other rate stands in: €200 a week is about
 * €857 for a 30-night month.
 */
export function browsingRate(offer: Prices & AccommodationCosts, unit: PricePeriod): { cents: number; converted: boolean } | null {
  const fixed = offer.fixedStayPrice;
  if (fixed) {
    const total = accommodationQuote(offer, { checkIn: fixed.startDay, checkOut: fixed.endDay })?.totalCents ?? fixed.cents;
    return { cents: total * NIGHTS_IN[unit] / (fixed.endDay - fixed.startDay), converted: true };
  }
  const rates = quotedRates(offer);
  const own = rates.find(([period]) => period === unit);
  const [period, rent] = own ?? rates[rates.length - 1] ?? [];
  if (!period || rent === undefined) return null;
  return { cents: advertisedRecurringRate(rent, period, offer).cents * NIGHTS_IN[unit] / NIGHTS_IN[period], converted: !own };
}

export function advertisedCostQualification(costs: AccommodationCosts, locale: "en" | "de" = "en") {
  const status = recurringCostStatus(costs);
  if (status === "unspecified") return locale === "de" ? "Zusatzkosten fallen an." : "Additional costs apply.";
  if (status === "missing") return locale === "de" ? "Zusatzkosten nicht angegeben." : "Additional costs not specified.";
  return null;
}

export function advertisedPrice(offer: Prices & AccommodationCosts, currency: string, locale: "en" | "de" = "en", allRates = false) {
  if (offer.swapOnly) return { text: swapOnlyText(offer.openEndedStartDay, locale), qualification: null };
  const qualification = advertisedCostQualification(offer, locale) ?? (!offer.fixedStayPrice && offer.oneTimeMandatoryCostCents
    ? locale === "de" ? "Einmalige Zusatzkosten fallen an." : "A one-time charge applies." : null);
  if (offer.fixedStayPrice) {
    const fixed = offer.fixedStayPrice;
    const cost = accommodationQuote(offer, { checkIn: fixed.startDay, checkOut: fixed.endDay });
    const text = formatFixedStayPrice({ ...fixed, cents: Math.round(cost?.totalCents ?? fixed.cents) }, currency, locale);
    return { text: cost?.recurringCents ? `≈ ${text}` : text, qualification };
  }
  const rates = quotedRates(offer);
  const selected = allRates ? rates : rates.slice(-1);
  const text = selected.map(([period, rent]) => {
    const total = advertisedRecurringRate(rent, period, offer);
    return `${total.estimated ? "≈ " : ""}${formatRate(Math.round(total.cents), period, currency, locale, true)}`;
  }).join(" · ");
  return { text, qualification };
}

/**
 * The advertised price in the currency someone searches in, such as "about
 * €836", one per rate that advertisedPrice shows. The host's own price is what
 * people pay, so this only ever goes next to it.
 */
export function approximatePrices(offer: Prices & AccommodationCosts, search: SearchCurrency | null | undefined, locale: "en" | "de" = "en", allRates = false): string[] {
  if (!search) return [];
  const { fixedStayPrice: fixed } = offer;
  const rates = quotedRates(offer);
  const cents = fixed
    ? [accommodationQuote(offer, { checkIn: fixed.startDay, checkOut: fixed.endDay })?.totalCents ?? fixed.cents]
    : (allRates ? rates : rates.slice(-1)).map(([period, rent]) => advertisedRecurringRate(rent, period, offer).cents);
  return cents.map(amount => approximateAmount(amount, search, locale));
}

export function approximateAmount(cents: number, search: SearchCurrency, locale: "en" | "de" = "en") {
  return `${locale === "de" ? "etwa" : "about"} ${formatMoney(Math.round(cents * search.factor), search.currency, false, locale)}`;
}

export function formatAdvertisedPrice(offer: Prices & AccommodationCosts, currency: string, locale: "en" | "de" = "en", allRates = false) {
  const { text, qualification } = advertisedPrice(offer, currency, locale, allRates);
  return [text, qualification].filter(Boolean).join(" · ");
}

export function accommodationQuote(offer: Prices & AccommodationCosts, stay: StaySpan) {
  if (!acceptsFixedStay(offer.fixedStayPrice, stay)) return null;
  const rentCents = offer.fixedStayPrice?.cents ?? quoteForStay(offer, stay)?.totalCents;
  if (rentCents === undefined) return null;
  const recurring = offer.recurringMandatoryCost;
  const recurringCents = recurring ? recurring.cents * periodsInStay(recurring.period, stay) : 0;
  return { rentCents, recurringCents, totalCents: rentCents + recurringCents + (offer.oneTimeMandatoryCostCents ?? 0), complete: !recurringCostsUnknown(offer) };
}

export const unknownRecurringCostCopy = {
  en: "Only the rent was compared. Ask the host about other costs.",
  de: "Nur die Miete wurde verglichen. Frag nach weiteren Kosten.",
};

/** The same, for the host whose post leaves the costs open. */
export const ownUnknownCostCopy = {
  en: "Only the rent was compared. Your post doesn’t say what the other costs are.",
  de: "Nur die Miete wurde verglichen. In deinem Beitrag fehlen die weiteren Kosten.",
};
