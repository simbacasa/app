import { expect, it } from "vitest";
import { accommodationQuote, advertisedPrice, browsingRate, advertisedRecurringRate, recurringCostsUnknown, unknownRecurringCostCopy } from "../accommodation-cost";
import { toDayNumber } from "../dates";
import { homeFit } from "../detail-fit";
import { matchPeople, criteriaForListing } from "../people-search";

const stay = { checkIn: toDayNumber("2027-03-01"), checkOut: toDayNumber("2027-04-01") };
const offer = {
  priceNightCents: null, priceWeekCents: null, priceMonthCents: 85000,
  blocks: [{ startDay: stay.checkIn, endDay: stay.checkOut }], minNights: null, maxNights: null, maxGuests: 2,
  currency: "EUR", roomType: "whole_flat" as const, lat: 52.52, lng: 13.41,
  mandatoryCosts: "Monthly utilities paid separately", utilityStatus: "not_included" as const,
  recurringMandatoryCost: { cents: 10000, period: "month" as const },
  depositCents: 50000,
};
const request = {
  ...stay, guests: 1, maxBudgetCents: 90000, budgetPeriod: "month" as const,
  currency: "EUR", roomType: "either" as const, cityLat: 52.52, cityLng: 13.41,
};

it("adds known recurring costs using the stay period and leaves deposits separate", () => {
  expect(accommodationQuote(offer, stay)).toEqual({
    rentCents: 85000, recurringCents: 10000, totalCents: 95000, complete: true,
  });
  const result = homeFit(offer, { ...stay, guests: 1, budgetCents: 90000, budgetPeriod: "month" });
  expect(result?.percent).toBeLessThan(100);
  expect(matchPeople([request], criteriaForListing(offer)).exact).toHaveLength(0);
});

it("keeps an ambiguous disclosure out of exact affordability", () => {
  const unknown = { ...offer, mandatoryCosts: "Utilities depend on usage", recurringMandatoryCost: null };
  expect(accommodationQuote(unknown, stay)).toMatchObject({ totalCents: 85000, complete: false });
  expect(homeFit(unknown, { ...stay, guests: 1, budgetCents: 90000, budgetPeriod: "month" }))
    .toMatchObject({ unknown: true, reasons: [unknownRecurringCostCopy.en] });
  expect(matchPeople([request], criteriaForListing(unknown)).near[0]).toMatchObject({ unknown: true });
});

it("does not add utilities included in the asking price", () => {
  const included = { ...offer, utilityStatus: "included" as const, mandatoryCosts: "None", recurringMandatoryCost: null };
  expect(recurringCostsUnknown(included)).toBe(false);
  expect(accommodationQuote(included, stay)).toMatchObject({ totalCents: 85000, complete: true });
  expect(matchPeople([request], criteriaForListing(included)).exact).toHaveLength(1);
});

it("advertises mandatory recurring totals and keeps the asking currency", () => {
  expect(advertisedPrice(offer, "EUR")).toEqual({ text: "€950 / month", qualification: null });
  expect(advertisedPrice({ ...offer, priceMonthCents: 1_200_000_000, recurringMandatoryCost: { cents: 100_000_000, period: "month" } }, "IDR").text)
    .toContain("13,000,000");
});

it("marks mixed-frequency recurring estimates and distinguishes missing from unspecified", () => {
  expect(advertisedRecurringRate(85000, "month", { recurringMandatoryCost: { cents: 7000, period: "week" } }))
    .toEqual({ cents: 115000, estimated: true });
  expect(advertisedPrice({ ...offer, recurringMandatoryCost: null }, "EUR").qualification).toBe("Additional costs apply.");
  expect(advertisedPrice({ ...offer, recurringMandatoryCost: null, mandatoryCosts: null, utilityStatus: null }, "EUR").qualification)
    .toBe("Additional costs not specified.");
  expect(advertisedPrice({ ...offer, recurringMandatoryCost: null, mandatoryCosts: "None", utilityStatus: "included" }, "EUR").qualification)
    .toBeNull();
});

it("adds a one-time charge once to a stay without advertising it as part of the monthly rent", () => {
  const withFee = { ...offer, oneTimeMandatoryCostCents: 2000 };
  expect(advertisedPrice(withFee, "EUR")).toEqual({ text: "€950 / month", qualification: "A one-time charge applies." });
  expect(accommodationQuote(withFee, stay)).toMatchObject({ rentCents: 85000, totalCents: 97000, complete: true });
  expect(advertisedPrice({ ...withFee, fixedStayPrice: { startDay: stay.checkIn, endDay: stay.checkOut, cents: 85000 } }, "EUR").text)
    .toContain("€970 total");
});

it("compares a home by its other rates when it has no price in the budget's unit", () => {
  const weekly = { priceNightCents: null, priceWeekCents: 21000, priceMonthCents: null };
  expect(browsingRate(weekly, "week")).toEqual({ cents: 21000, converted: false });
  expect(browsingRate(weekly, "month")).toEqual({ cents: 90000, converted: true });
  expect(browsingRate({ ...weekly, recurringMandatoryCost: { cents: 700, period: "week" } }, "month")?.cents).toBe(93000);
  expect(browsingRate({ priceNightCents: 4000, priceWeekCents: 21000, priceMonthCents: 80000 }, "month")).toEqual({ cents: 80000, converted: false });
  expect(browsingRate({ priceNightCents: null, priceWeekCents: null, priceMonthCents: null,
    fixedStayPrice: { cents: 60000, startDay: 0, endDay: 20 } }, "month")).toEqual({ cents: 90000, converted: true });
  expect(browsingRate({ priceNightCents: null, priceWeekCents: null, priceMonthCents: null }, "month")).toBeNull();
});
