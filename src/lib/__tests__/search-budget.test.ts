/**
 * Budgets per night, week or month in the main search (pricing.ts), and
 * near-miss wording in the budget's own unit (matching.ts).
 */
import { describe, it, expect } from "vitest";
import { addMonths, budgetPerNight, isPricePeriod, nightsPerPeriod, quoteForStay, splitStay, stayPricePerNight, suggestBudgetPeriod } from "@/lib/pricing";
import { toDayNumber } from "@/lib/dates";
import { explainShortfall, scoreNearMiss } from "@/lib/matching";

const prices = (night: number | null, week: number | null, month: number | null) =>
  ({ priceNightCents: night, priceWeekCents: week, priceMonthCents: month });

describe("which unit the dates suggest", () => {
  it("per night for short stays, per week from a week, per month from four weeks", () => {
    expect(suggestBudgetPeriod(0)).toBe("night");
    expect(suggestBudgetPeriod(6)).toBe("night");
    expect(suggestBudgetPeriod(7)).toBe("week");
    expect(suggestBudgetPeriod(27)).toBe("week");
    expect(suggestBudgetPeriod(28)).toBe("month");
    expect(suggestBudgetPeriod(90)).toBe("month");
  });

  it("knows the three units only", () => {
    expect(isPricePeriod("week")).toBe(true);
    expect(isPricePeriod("year")).toBe(false);
    expect(isPricePeriod(null)).toBe(false);
  });
});

describe("a budget as a nightly amount", () => {
  it("divides by 1, 7 or 30 nights", () => {
    expect(budgetPerNight(4000, "night")).toBe(4000);
    expect(budgetPerNight(28000, "week")).toBe(4000);
    expect(budgetPerNight(90000, "month")).toBe(3000);
  });
});

describe("what a place costs per night for the stay", () => {
  it("uses the rate the stay would actually be billed at", () => {
    // Monthly only: 5 nights still cost a whole month.
    expect(stayPricePerNight(prices(null, null, 90000), 5)).toBe(18000);
    // Monthly only, a month: €30 a night.
    expect(stayPricePerNight(prices(null, null, 90000), 30)).toBe(3000);
    // Nightly and monthly: a long stay lands on the cheaper monthly rate.
    expect(stayPricePerNight(prices(5000, null, 90000), 30)).toBe(3000);
    expect(stayPricePerNight(prices(5000, null, 90000), 3)).toBe(5000);
  });
});

describe("over budget, said in the budget's unit", () => {
  const host = { blocks: [{ startDay: 100, endDay: 200 }], minNights: null, maxNights: null, maxGuests: 2 };
  const stay = { checkIn: 110, checkOut: 140 };

  it("per month when the budget was per month", () => {
    // Budget €900/month = €30/night; the place costs €32/night for the stay.
    const near = scoreNearMiss({ ...host, pricePerNightCents: 3200 },
      { stay, guests: 1, maxPricePerNightCents: budgetPerNight(90000, "month"), budgetPeriod: "month" })!;
    const s = near.shortfalls.find((x) => x.kind === "overBudget")!;
    expect(explainShortfall(s)).toBe("€60/month over your budget");
  });

  it("per night when no unit was given (old links)", () => {
    const near = scoreNearMiss({ ...host, pricePerNightCents: 3200 },
      { stay, guests: 1, maxPricePerNightCents: 3000 })!;
    const s = near.shortfalls.find((x) => x.kind === "overBudget")!;
    expect(explainShortfall(s)).toBe("€2/night over your budget");
  });
});

describe("a month is a calendar month (28 to 31 nights)", () => {
  const span = (a: string, b: string) => ({ checkIn: toDayNumber(a), checkOut: toDayNumber(b) });
  const monthly = prices(null, null, 100000);

  it("counts February as one month of 28 nights", () => {
    expect(splitStay(span("2027-02-01", "2027-03-01"))).toMatchObject({ nights: 28, months: 1, restNights: 0 });
    expect(quoteForStay(monthly, span("2027-02-01", "2027-03-01"))!.totalCents).toBe(100000);
  });

  it("counts a 31-night month as one month", () => {
    expect(splitStay(span("2027-03-01", "2027-04-01"))).toMatchObject({ nights: 31, months: 1, restNights: 0 });
    expect(quoteForStay(monthly, span("2027-03-01", "2027-04-01"))!.totalCents).toBe(100000);
  });

  it("counts 28 nights from mid-month, across two months, as one month", () => {
    expect(splitStay(span("2027-01-20", "2027-02-17"))).toMatchObject({ nights: 28, months: 1, restNights: 0 });
    expect(quoteForStay(monthly, span("2027-01-20", "2027-02-17"))!.totalCents).toBe(100000);
  });

  it("counts days after a full month as a share of the next one", () => {
    // 10 Jan → 14 Feb: one month (to 10 Feb) + 4 nights.
    expect(splitStay(span("2027-01-10", "2027-02-14"))).toMatchObject({ months: 1, restNights: 4 });
    // 10 Feb to 10 Mar has 28 nights, so 4 of them are a seventh of the month.
    expect(quoteForStay(monthly, span("2027-01-10", "2027-02-14"))!.totalCents).toBeCloseTo(114286, 0);
    // A cheaper nightly rate still wins.
    expect(quoteForStay(prices(3400, null, 100000), span("2027-01-10", "2027-02-14"))!.totalCents).toBe(113600);
    // Shorter than a month, a monthly price stays the price.
    expect(quoteForStay(monthly, span("2027-01-10", "2027-01-24"))!.totalCents).toBe(100000);
  });

  it("keeps a home within a monthly budget when the stay gets a few days longer", () => {
    for (const end of ["2027-02-25", "2027-02-27", "2027-03-05", "2027-03-24", "2027-03-25", "2027-04-02"]) {
      const s = span("2027-01-25", end);
      expect(stayPricePerNight(prices(null, null, 48000), s)).toBeLessThanOrEqual(budgetPerNight(60000, "month", s));
    }
  });

  it("knows the end of a short month (31 Jan + 1 month = 28 Feb)", () => {
    expect(addMonths(toDayNumber("2027-01-31"), 1)).toBe(toDayNumber("2027-02-28"));
  });

  it("without dates, 28 to 31 nights is one month", () => {
    expect(splitStay(28).months).toBe(1);
    expect(splitStay(31)).toMatchObject({ months: 1, restNights: 0 });
    expect(splitStay(60)).toMatchObject({ months: 2, restNights: 0 });
  });

  it("turns a monthly budget into a nightly one for the month in question", () => {
    expect(budgetPerNight(100000, "month", span("2027-02-01", "2027-03-01"))).toBeCloseTo(100000 / 28);
    expect(budgetPerNight(100000, "month", span("2027-03-01", "2027-04-01"))).toBeCloseTo(100000 / 31);
  });

  it("a place at exactly €1,000/month fits a €1,000/month budget in any month", () => {
    for (const [a, b] of [["2027-02-01", "2027-03-01"], ["2027-03-01", "2027-04-01"], ["2027-01-20", "2027-02-17"]]) {
      const s = span(a, b);
      expect(stayPricePerNight(monthly, s)).toBeLessThanOrEqual(budgetPerNight(100000, "month", s));
    }
  });

  it("says how far over the budget a place is, per month", () => {
    const s = span("2027-03-01", "2027-04-01");
    const host = { blocks: [{ startDay: s.checkIn - 5, endDay: s.checkOut + 5 }], minNights: null, maxNights: null, maxGuests: 2,
      pricePerNightCents: stayPricePerNight(prices(null, null, 110000), s) };
    const near = scoreNearMiss(host, { stay: s, guests: 1, maxPricePerNightCents: budgetPerNight(100000, "month", s),
      budgetPeriod: "month", budgetPeriodNights: nightsPerPeriod("month", s) })!;
    expect(explainShortfall(near.shortfalls.find((x) => x.kind === "overBudget")!)).toBe("€100/month over your budget");
  });
});
