import { expect, it } from "vitest";
import { availabilityThrough, openEndedBudget } from "../open-ended-availability";
import { formatRequestedPeriods, requestPeriods } from "../request-periods";
import { fromDayNumber, todayInBerlin, toDayNumber } from "../dates";
import { matchPeople } from "../people-search";
import { requestSchema } from "../validation";

it("keeps open-ended searches out of finite period and duration calculations", () => {
  const request = { checkIn: toDayNumber("2027-03-01"), checkOut: null, openEndedMinimumNights: 30 };
  expect(requestPeriods(request)).toEqual([]);
  expect(formatRequestedPeriods(request)).toMatch(/Open-ended · Minimum 30 nights/);
  expect(availabilityThrough([], 10, 20)).toEqual([{ startDay: 10, endDay: 20 }]);
  expect(availabilityThrough([], 20, 20)).toEqual([]);
});

it("distinguishes indefinite compatibility from a finite stay that covers the minimum", () => {
  const today = todayInBerlin();
  const search = { checkIn: today + 5, checkOut: null, openEndedMinimumNights: 14, datesFlexible: true,
    cityLat: 52.52, cityLng: 13.405, roomType: "either" as const, guests: 1,
    maxBudgetCents: null, budgetPeriod: null, currency: "EUR" };
  expect(matchPeople([search], { availability: [{ startDay: today + 10, endDay: today + 20 }] }).near).toHaveLength(0);
  expect(matchPeople([search], { availability: [{ startDay: today + 10, endDay: today + 30 }] }).near[0].reasons[0]).toContain("minimum stay");
  expect(matchPeople([search], { openEndedStartDay: today + 10 }).near[0].unknown).toBe(true);
  expect(matchPeople([{ ...search, datesFlexible: false }], { openEndedStartDay: today + 10 }).near).toHaveLength(0);
});

it("compares recurring costs in the asking currency without pricing an indefinite stay", () => {
  const prices = { priceNightCents: null, priceWeekCents: null, priceMonthCents: 85000,
    mandatoryCosts: "Electricity", recurringMandatoryCost: { cents: 10000, period: "month" as const }, oneTimeMandatoryCostCents: 50000 };
  const search = { maxBudgetCents: 90000, budgetPeriod: "month" as const, currency: "EUR" };
  expect(openEndedBudget(prices, search, "EUR", null).fit).toBe("over");
  expect(openEndedBudget(prices, search, "GBP", null).fit).toBe("unknown");
  const rates = { source: "Frankfurter / ECB" as const, rates: {
    GBP: { rate: 1.1, referenceDate: fromDayNumber(todayInBerlin()) },
  } };
  expect(openEndedBudget(prices, search, "GBP", rates).fit).toBe("fits");
  expect(openEndedBudget({ ...prices, recurringMandatoryCost: null, utilityStatus: "not_included" }, search, "EUR", null).fit).toBe("unknown");
});

it("rejects a fixed total budget and finite alternatives for a search that has no departure", () => {
  const input = {
    checkIn: "2030-03-01", checkOut: null, city: "Berlin", country: "DE", cityLat: 52.52, cityLng: 13.405,
    datesFlexible: true, guests: 1, areas: [], roomType: "either", note: null, withPets: false, withChildren: false,
    maxBudgetCents: 90000, budgetPeriod: "month", needsAnmeldung: false, flintaOnly: false,
  };
  expect(requestSchema.safeParse(input).success).toBe(true);
  expect(requestSchema.safeParse({ ...input, budgetPeriod: "total" }).success).toBe(false);
  expect(requestSchema.safeParse({ ...input, requestedPeriods: [{ start: "2030-03-01", end: "2030-04-01" }] }).success).toBe(false);
});
