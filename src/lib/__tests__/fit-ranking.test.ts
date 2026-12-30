import { describe, expect, it } from "vitest";
import { byFit, criteriaForListing, matchPeople, personFit } from "../people-search";
import { ownSearchQuery } from "../own-search";
import { toDayNumber } from "../dates";

describe("person fit", () => {
  it("is 100 only when nothing is off", () => {
    expect(personFit(1)).toBe(100);
    expect(personFit(1, 790 / 800)).toBe(99);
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

describe("people without a budget, for a home at €900 a month", () => {
  const checkIn = toDayNumber("2027-03-01");
  const checkOut = toDayNumber("2027-06-01");
  const base = { city: "Berlin", cityLat: 52.52, cityLng: 13.405, roomType: "either" as const,
    currency: "EUR", guests: 1, checkIn, checkOut };
  const budget = (id: string, euros: number | null, over = {}) => ({ ...base, id,
    maxBudgetCents: euros === null ? null : euros * 100, budgetPeriod: euros === null ? null : "month" as const, ...over });
  const host = { checkIn, checkOut, priceCents: 90000, pricePeriod: "month" as const, currency: "EUR", requireKnownBudget: true };
  const order = (people: Parameters<typeof matchPeople>[0]) => {
    const { exact, near } = matchPeople(people, host);
    return [...exact, ...byFit(near)].map((m) => (m.request as unknown as { id: string }).id);
  };

  it("come after budgets up to 10% short and before lower ones, whoever is newest", () => {
    const people = [budget("none", null), budget("650", 650), budget("800", 800), budget("810", 810), budget("850", 850), budget("900", 900)];
    const expected = ["900", "850", "810", "none", "800", "650"];
    expect(order(people)).toEqual(expected);
    expect(order([...people].reverse())).toEqual(expected);
  });
  it("still lose places for the nights the host can't cover", () => {
    const half = { checkIn: checkIn + 46, checkOut: checkOut + 46 };
    expect(order([budget("none half", null, half), budget("650", 650), budget("none", null)])).toEqual(["none", "650", "none half"]);
  });
  it("follow the same rule without a move-out date, with the note", () => {
    const open = { checkOut: null, openEndedMinimumNights: 30, datesFlexible: true };
    expect(order([budget("none open", null, open), budget("810", 810), budget("800", 800)])).toEqual(["810", "none open", "800"]);
    expect(matchPeople([budget("none open", null, open)], host).near[0].reasons).toContain("They haven’t given a budget.");
  });
  it("compares a typed price with budgets that have no move-out date", () => {
    const open = { checkOut: null, openEndedMinimumNights: 30, datesFlexible: true };
    expect(order([budget("300 open", 300, open), budget("none", null), budget("850 open", 850, open), budget("650", 650), budget("900 open", 900, open)]))
      .toEqual(["900 open", "850 open", "none", "650", "300 open"]);
    const [low] = matchPeople([budget("300 open", 300, open)], host).near;
    expect(low).toMatchObject({ fit: 33 });
    expect(low.reasons).toContain("Your price is above their budget.");
    // Without dates, a budget that reaches the price has nothing off.
    const undated = { ...host, checkIn: null, checkOut: null };
    expect(matchPeople([budget("900 open", 900, open)], undated).exact).toHaveLength(1);
    // A total for the whole stay is compared per night.
    const total = { ...host, priceCents: null, fixedStayPrice: { cents: 270000, startDay: checkIn, endDay: checkOut } };
    expect(matchPeople([budget("300 open", 300, open)], total).near[0].reasons).toContain("Your price is above their budget.");
  });
});

it("ranks people without a budget the same way against your own home", () => {
  const checkIn = toDayNumber("2027-03-01");
  const checkOut = toDayNumber("2027-06-01");
  const base = { cityLat: 50.73, cityLng: 7.1, roomType: "either" as const, currency: "EUR", guests: 1, checkIn, checkOut, areas: [] };
  const people = [{ ...base, id: "none", maxBudgetCents: null, budgetPeriod: null },
    ...[650, 810, 900].map(euros => ({ ...base, id: String(euros), maxBudgetCents: euros * 100, budgetPeriod: "month" as const }))];
  const { exact, near } = matchPeople(people, criteriaForListing({ lat: 50.73, lng: 7.1, currency: "EUR", maxGuests: 2, roomType: "whole_flat",
    blocks: [{ startDay: checkIn, endDay: checkOut }], priceNightCents: null, priceWeekCents: null, priceMonthCents: 90000 }));
  const ranked = byFit([...exact, ...near]);
  expect(ranked.map((m) => m.request.id)).toEqual(["900", "810", "none", "650"]);
  // Only a detail is missing, so it reads "Could fit your home".
  expect(ranked[2]).toMatchObject({ fit: 99, unknown: true, reasons: ["They haven’t given a budget."] });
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
