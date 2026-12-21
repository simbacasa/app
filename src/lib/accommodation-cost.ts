import { acceptsFixedStay, formatFixedStayPrice, formatRate, NIGHTS_IN, periodsInStay, quotedRates, quoteForStay, type PricePeriod, type Prices, type StaySpan } from "./pricing";
import { mandatoryCostDetails, readUtilityStatus, type UtilityStatus } from "./utilities";

export type RecurringMandatoryCost = { cents: number; period: PricePeriod };
export type AccommodationCosts = {
  mandatoryCosts?: string | null;
  utilityStatus?: UtilityStatus | null;
  utilitiesIncluded?: boolean | null;
  oneTimeMandatoryCostCents?: number | null;
  recurringMandatoryCost?: RecurringMandatoryCost | null;
};

export function recurringCostStatus(costs: AccommodationCosts) {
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

export function advertisedCostQualification(costs: AccommodationCosts, locale: "en" | "de" = "en") {
  const status = recurringCostStatus(costs);
  if (status === "unspecified") return locale === "de" ? "Zusatzkosten fallen an." : "Additional costs apply.";
  if (status === "missing") return locale === "de" ? "Zusatzkosten nicht angegeben." : "Additional costs not specified.";
  return null;
}

export function advertisedPrice(offer: Prices & AccommodationCosts, currency: string, locale: "en" | "de" = "en", allRates = false) {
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
  en: "Comparison covers rent only. Mandatory costs outside rent could not be calculated.",
  de: "Der Vergleich berücksichtigt nur die Miete. Verpflichtende Zusatzkosten konnten nicht berechnet werden.",
};
