import { describe, expect, it } from "vitest";
import { byFit, matchPeople, personFit } from "../people-search";
import { ownSearchQuery } from "../own-search";
import { toDayNumber } from "../dates";

describe("person fit", () => {
  it("is 100 only when nothing is off", () => {
    expect(personFit(1)).toBe(100);
    expect(personFit(1, 790 / 800)).toBe(99);
    expect(personFit(1, 1, true)).toBe(67);
  });
  it("uses the share of their nights you can host", () => {
    expect(personFit(0.5)).toBe(50);
    expect(personFit(0.5, 0.5)).toBe(25);
    expect(personFit(0.999)).toBe(99);
  });
  it("ranks best fit first and keeps newest-first among equals", () => {
    const ranked = byFit([{ id: "a", fit: 50 }, { id: "b", fit: 100 }, { id: "c", fit: 50 }]);
    expect(ranked.map((m) => m.id)).toEqual(["b", "a", "c"]);
  });
  it("scores matches from a host's home", () => {
    const base = { city: "Berlin", cityLat: 52.52, cityLng: 13.405, roomType: "either" as const,
      maxBudgetCents: null, budgetPeriod: null, currency: "EUR", guests: 1 };
    const { exact, near } = matchPeople([
      { ...base, id: 1, checkIn: 10, checkOut: 20 },
      { ...base, id: 2, checkIn: 15, checkOut: 25 },
    ], { checkIn: 10, checkOut: 20, near: { lat: 52.52, lng: 13.405 }, guests: 2 });
    expect(exact.map((m) => [m.request.id, m.fit])).toEqual([[1, 100]]);
    expect(near.map((m) => [m.request.id, m.fit])).toEqual([[2, 50]]);
  });
});

it("puts a budget just under the price before one far below it", () => {
  const base = { city: "Berlin", cityLat: 52.52, cityLng: 13.405, roomType: "either" as const,
    budgetPeriod: "month" as const, currency: "EUR", guests: 1,
    checkIn: toDayNumber("2027-03-01"), checkOut: toDayNumber("2027-06-01") };
  const { near } = matchPeople([{ ...base, id: 1, maxBudgetCents: 30000 }, { ...base, id: 2, maxBudgetCents: 79000 }],
    { checkIn: base.checkIn, checkOut: base.checkOut, priceCents: 80000, pricePeriod: "month", currency: "EUR" });
  expect(byFit(near).map((m) => [m.request.id, m.fit])).toEqual([[2, 99], [1, 38]]);
});

describe("own search as a home search", () => {
  it("carries city, box, dates, people, budget and needs, and marks it as mine", () => {
    const q = ownSearchQuery({
      id: 7, city: "Berlin", country: "DE", cityLat: 52.52, cityLng: 13.405,
      checkIn: toDayNumber("2027-01-10"), checkOut: toDayNumber("2027-02-14"), guests: 2,
      maxBudgetCents: 110000, budgetPeriod: "month", roomType: "either",
      flintaOnly: false, needsAnmeldung: true, withPets: false,
    });
    expect(q.get("checkIn")).toBe("2027-01-10");
    expect(q.get("checkOut")).toBe("2027-02-14");
    expect(q.get("maxPrice")).toBe("1100");
    expect(q.get("budgetUnit")).toBe("month");
    expect(q.get("roomType")).toBeNull();
    expect(q.get("anmeldung")).toBe("1");
    expect(q.get("mine")).toBe("7");
    const [s, w, n, e] = q.get("bbox")!.split(",").map(Number);
    expect(s < 52.52 && n > 52.52 && w < 13.405 && e > 13.405).toBe(true);
  });
});
