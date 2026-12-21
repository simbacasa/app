import { expect, it } from "vitest";
import { toDayNumber } from "../dates";
import { totalNights } from "../blocks";
import { acceptsStayLength } from "../explore-stay";
import { matchPeople } from "../people-search";
import { formatMoney, quoteForStay } from "../pricing";
import { normaliseRequestPeriods } from "../request-periods";

const day = toDayNumber;
const january = { startDay: day("2027-01-01"), endDay: day("2027-01-31") };

it("counts the overlapping January example as 30 nights and retains disjoint periods", () => {
  const periods = normaliseRequestPeriods({
    checkIn: "2027-01-01",
    checkOut: "2027-01-31",
    requestedPeriods: [
      { start: "2027-01-01", end: "2027-01-31" },
      { start: "2027-01-17", end: "2027-01-31" },
      { start: "2027-03-01", end: "2027-03-15" },
    ],
  });
  expect(periods).toEqual([january, { startDay: day("2027-03-01"), endDay: day("2027-03-15") }]);
  expect(totalNights(periods.slice(0, 1))).toBe(30);
});

it.each([[3, "night"], [2, "week"], [3, "month"], [12, "month"]] as const)(
  "fits a finite %i %s stay while respecting the host's maximum",
  (amount, unit) => {
    const home = {
      blocks: [{ startDay: day("2027-01-01"), endDay: day("2028-01-01") }],
      minNights: null,
      maxNights: null,
    };
    const stay = { amount, unit, moveIn: null };
    expect(acceptsStayLength(home, stay, january.startDay)).toBe(true);
    expect(acceptsStayLength({ ...home, maxNights: 2 }, stay, january.startDay)).toBe(false);
  },
);

it("uses the applicable quoted rate for three nights, two weeks and a month", () => {
  const rates = { priceNightCents: 5000, priceWeekCents: 28000, priceMonthCents: 90000 };
  expect(quoteForStay(rates, 3)).toMatchObject({ period: "night", totalCents: 15000 });
  expect(quoteForStay(rates, 14)).toMatchObject({ period: "week", totalCents: 56000 });
  expect(quoteForStay(rates, 31)).toMatchObject({ period: "month", totalCents: 90000 });
});

it("keeps currencies distinct for display and budget matching", () => {
  expect(formatMoney(125000, "EUR", false, "en")).toBe("€1,250");
  expect(formatMoney(125000, "EUR", false, "de").replace(/\s/g, " ")).toBe("1.250 €");
  const seeker = {
    checkIn: january.startDay,
    checkOut: january.endDay,
    guests: 1,
    roomType: "either" as const,
    maxBudgetCents: 4500,
    budgetPeriod: "night" as const,
    currency: "GBP",
    cityLat: 51.5074,
    cityLng: -0.1278,
  };
  expect(matchPeople([seeker], {
    checkIn: january.startDay,
    checkOut: january.endDay,
    priceCents: 5000,
    pricePeriod: "night",
    currency: "EUR",
  })).toMatchObject({ exact: [], near: [{ unknown: true }] });
});
