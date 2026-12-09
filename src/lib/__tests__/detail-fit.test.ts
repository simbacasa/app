import { describe, expect, it } from "vitest";
import { homeFit, wantsFromRequest, wantsFromSearchUrl } from "../detail-fit";
import { toDayNumber } from "../dates";

const d = (s: string) => toDayNumber(s);
const home = {
  blocks: [{ startDay: d("2027-01-01"), endDay: d("2027-02-28") }], minNights: null, maxNights: null,
  maxGuests: 2, currency: "EUR", priceNightCents: 4000, priceWeekCents: null, priceMonthCents: null,
};

describe("detail fit", () => {
  it("reads dates, people and budget from a search link", () => {
    const w = wantsFromSearchUrl("/search?checkIn=2027-01-10&checkOut=2027-01-20&guests=2&maxPrice=30&budgetUnit=night");
    expect(w).toMatchObject({ checkIn: d("2027-01-10"), checkOut: d("2027-01-20"), guests: 2, budgetCents: 3000, budgetPeriod: "night" });
    expect(wantsFromSearchUrl("/search?sort=newest")).toBeNull();
    expect(wantsFromSearchUrl("https://evil.example/search?checkIn=2027-01-10")).toBeNull();
  });

  it("is 100% for an exact fit and explains a near one", () => {
    const base = { checkIn: d("2027-01-10"), checkOut: d("2027-01-20"), guests: 1, budgetCents: null, budgetPeriod: "night" as const };
    expect(homeFit(home, base)).toEqual({ percent: 100, reasons: [] });
    const over = homeFit(home, { ...base, budgetCents: 3000 });
    expect(over!.percent).toBeLessThan(100);
    expect(over!.reasons[0]).toMatch(/over your budget/);
    expect(homeFit(home, { ...base, checkIn: d("2027-06-01"), checkOut: d("2027-06-10") })).toBeNull();
  });

  it("uses a search post only for the same city, and its budget only in the same currency", () => {
    const r = { city: "Berlin", checkIn: 1, checkOut: 5, guests: 1, maxBudgetCents: 5000, budgetPeriod: "night" as const, currency: "EUR" };
    expect(wantsFromRequest(r, { city: "Lisbon", currency: "EUR" })).toBeNull();
    expect(wantsFromRequest(r, { city: "berlin", currency: "EUR" })!.budgetCents).toBe(5000);
    expect(wantsFromRequest(r, { city: "Berlin", currency: "GBP" })!.budgetCents).toBeNull();
  });
});

describe("best of your posts", () => {
  it("compares a home with your best-fitting search in its city and names it", async () => {
    const { bestHomeFit } = await import("../detail-fit");
    const berlin = { ...home, city: "Berlin" };
    const r = (checkIn: string, checkOut: string, city = "Berlin") => ({
      city, checkIn: d(checkIn), checkOut: d(checkOut), guests: 1, maxBudgetCents: null, budgetPeriod: null, currency: "EUR",
    });
    // One only partly inside the free dates, one fully inside, one elsewhere.
    const best = bestHomeFit(berlin, [r("2027-02-20", "2027-03-10"), r("2027-01-05", "2027-01-15"), r("2027-01-05", "2027-01-15", "Lisbon")]);
    expect(best!.fit.percent).toBe(100);
    expect(best!.label).toBe("with your Berlin search, 5 Jan to 15 Jan 2027");
    expect(bestHomeFit(berlin, [r("2027-01-05", "2027-01-15", "Lisbon")])).toBeNull();
  });
});
