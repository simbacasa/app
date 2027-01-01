import type { AccommodationCosts } from "./accommodation-cost";
import { advertisedCostQualification } from "./accommodation-cost";
import { formatMoney } from "./currency";
import { quotedRates, type PricePeriod, type Prices } from "./pricing";
import { mandatoryCostDetails, readUtilityStatus } from "./utilities";

export type ReceiptRow = { label: string; amount: string };
/** `rows` add up to the price above them. `apart` is paid once on top of it. */
export type RentReceipt = { rows: ReceiptRow[]; apart: ReceiptRow[]; notes: string[] };

/** A host's own words fit beside the amount up to about this length. Longer ones get a line of their own. */
const LABEL_LENGTH = 28;

/**
 * What makes up the price on a home's page, each cost once. The host describes
 * all extra costs in one field, so their words only label a row when there is a
 * single amount they can belong to.
 */
export function rentReceipt(listing: Prices & AccommodationCosts & { depositCents: number }, currency: string, locale: "en" | "de" = "en"): RentReceipt {
  const de = locale === "de";
  const money = (cents: number) => formatMoney(cents, currency, true, locale);
  const per = (period: PricePeriod) => de ? { night: "pro Nacht", week: "pro Woche", month: "pro Monat" }[period] : `per ${period}`;
  const { fixedStayPrice: fixed, recurringMandatoryCost: regular, oneTimeMandatoryCostCents: once } = listing;
  const details = mandatoryCostDetails(listing.mandatoryCosts);
  const named = details.length > 0 && details.length <= LABEL_LENGTH && !details.includes("\n") && Boolean(regular) !== Boolean(once);

  const rates = quotedRates(listing);
  const rows: ReceiptRow[] = [];
  const apart: ReceiptRow[] = [];
  if (regular || (fixed && once)) {
    // The unit is already beside the price when everything is counted in the same one.
    const sameUnit = !fixed && rates.length === 1 && rates[0][0] === regular?.period;
    const rent = de ? "Miete" : "Rent";
    if (fixed) rows.push({ label: rent, amount: money(fixed.cents) });
    else for (const [period, cents] of rates) rows.push({ label: rent, amount: sameUnit ? money(cents) : `${money(cents)} ${per(period)}` });
    if (regular) rows.push({ label: named ? details : de ? "Regelmäßige Kosten" : "Regular costs",
      amount: sameUnit ? money(regular.cents) : `${money(regular.cents)} ${per(regular.period)}` });
  }
  if (once) {
    // A price for the whole stay already has the one-time cost in it.
    (fixed ? rows : apart).push(named ? { label: details, amount: `${money(once)} ${de ? "einmalig" : "once"}` }
      : { label: de ? "Einmalige Kosten" : "One-time costs", amount: money(once) });
  }
  if (listing.depositCents > 0) apart.push({ label: de ? "Erstattungsfähige Kaution" : "Refundable deposit", amount: money(listing.depositCents) });

  const notes: string[] = [];
  const utilities = readUtilityStatus(listing.utilityStatus, listing.utilitiesIncluded);
  // Stays even beside a row for regular costs: only the host knows if that amount covers them.
  const utilityNote = utilities && (de ? {
    included: "Nebenkosten inklusive.", partly_included: "Nebenkosten teilweise inklusive.", not_included: "Nebenkosten nicht inklusive.",
  } : { included: "Utilities included.", partly_included: "Utilities partly included.", not_included: "Utilities not included." })[utilities];
  const noOtherCosts = Boolean(listing.mandatoryCosts?.trim()) && !details && !regular && !once;
  const summary = [utilityNote, noOtherCosts && (de ? "Keine weiteren Pflichtkosten." : "No other mandatory costs.")].filter(Boolean).join(" ");
  if (summary) notes.push(summary);
  if (details && !named) {
    notes.push(regular || once ? `${de ? "Kosten für" : "Costs are for"}: ${details}` : `${de ? "Weitere Pflichtkosten" : "Other mandatory costs"}: ${details}`);
  }
  const qualification = advertisedCostQualification(listing, locale);
  const alreadySaid = Boolean(details) || utilities === "partly_included" || utilities === "not_included";
  if (qualification && !alreadySaid) notes.push(qualification);
  return { rows, apart, notes };
}
