/**
 * Budgets per night, week or month in the main search (pricing.ts), and
 * near-miss wording in the budget's own unit (matching.ts).
 */
import { describe, it, expect } from "vitest";
import { budgetPerNight, isPricePeriod, stayPricePerNight, suggestBudgetPeriod } from "@/lib/pricing";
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
