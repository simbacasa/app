import { describe, expect, it } from "vitest";
import { toDayNumber as day, fromDayNumber, todayInBerlin } from "../dates";
import { flexibleStays, formatFlexibleDuration, validFlexibleDuration } from "../flexible-search";
import { matchPeople } from "../people-search";
import { requestSchema } from "../validation";

const period = (start: string, end: string) => ({ startDay: day(start), endDay: day(end) });
const months = { unit: "month" as const, desired: 2, minimum: null, maximum: null };
const input = {
  checkIn: "2030-03-01", checkOut: "2030-06-30", city: "Berlin", country: "DE", cityLat: 52.52, cityLng: 13.405,
  datesFlexible: true, guests: 1, areas: [], roomType: "either", note: null, withPets: false, withChildren: false,
  maxBudgetCents: 90_000, budgetPeriod: "month", needsAnmeldung: false, flintaOnly: false, swapListingId: null,
  flexibleDuration: months,
};

describe("flexible home search dates", () => {
  it("finds calendar months in a later continuous stretch", () => {
    const window = period(input.checkIn, input.checkOut);
    const blocks = [period("2030-04-01", "2030-05-01"), period("2030-05-01", "2030-06-30")];
    expect(flexibleStays(window, months, blocks).next().value).toEqual(period("2030-04-01", "2030-06-01"));
    const endOfMonth = period("2030-01-31", "2030-02-28");
    expect(flexibleStays(endOfMonth, { ...months, desired: 1 }, [endOfMonth]).next().value).toEqual(endOfMonth);
  });

  it("rejects gaps and observes both sides' duration limits", () => {
    const window = period(input.checkIn, input.checkOut);
    const blocks = [period("2030-03-01", "2030-03-31"), period("2030-04-15", "2030-05-30")];
    expect(flexibleStays(window, months, blocks).next().done).toBe(true);
    const ranged = { unit: "week" as const, desired: 4, minimum: 2, maximum: 6 };
    const exact = period("2030-04-15", "2030-05-01");
    expect(flexibleStays(window, ranged, blocks, { fixedStayPrice: { ...exact, cents: 80000 } }).next().value).toEqual(exact);
    expect(flexibleStays(window, ranged, blocks, { maxNights: 13 }).next().done).toBe(true);
    expect(flexibleStays(window, ranged, blocks, { minNights: 43 }).next().done).toBe(true);
    expect(formatFlexibleDuration(ranged)).toBe("2–6 weeks");
  });

  it("validates the desired stay, date bounds and exclusive availability modes", () => {
    expect(requestSchema.safeParse(input).success).toBe(true);
    expect(requestSchema.safeParse({ ...input, checkOut: "2030-04-15" }).success).toBe(false);
    expect(requestSchema.safeParse({ ...input, checkIn: "2030-02-30" }).success).toBe(false);
    expect(requestSchema.safeParse({ ...input, requestedPeriods: [{ start: input.checkIn, end: input.checkOut }] }).success).toBe(false);
    expect(requestSchema.safeParse({ ...input, flexibleDuration: { ...months, minimum: 3 } }).success).toBe(false);
    expect(validFlexibleDuration({ unit: "night", desired: 3, minimum: null, maximum: null }, period("2030-04-01", "2030-04-04"))).toBe(true);
    expect(requestSchema.safeParse({ ...input, flexibleDuration: null, requestedPeriods: [
      { start: "2030-03-01", end: "2030-04-01" }, { start: "2030-05-01", end: "2030-06-01" },
    ] }).success).toBe(true);
  });

  it("compares charges for a qualifying stay and distinguishes unavailable currency rates", () => {
    const search = { ...input, roomType: "either" as const, currency: "EUR", budgetPeriod: "month" as const,
      checkIn: day(input.checkIn), checkOut: day(input.checkOut) };
    const host = { availability: [period("2030-04-01", "2030-06-30")], priceCents: 85_000, pricePeriod: "month" as const,
      prices: { priceNightCents: null, priceWeekCents: null, priceMonthCents: 85_000, mandatoryCosts: "Electricity",
        recurringMandatoryCost: { cents: 10_000, period: "month" as const } } };
    expect(matchPeople([search], { ...host, currency: "EUR" }).near[0].reasons[0]).toContain("under your price");
    expect(matchPeople([search], { ...host, currency: "GBP" }).near[0].unknown).toBe(true);
    expect(matchPeople([search], { ...host, currency: "GBP", exchangeRates: {
      source: "Frankfurter / ECB", rates: { GBP: { rate: 1.1, referenceDate: fromDayNumber(todayInBerlin()) } },
    } }).exact).toHaveLength(1);
  });
});
