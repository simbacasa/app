import { describe, expect, it } from "vitest";
import { matchPeople, type PeopleRequest } from "../people-search";
import { requestPeriods } from "../request-periods";
import { totalNights } from "../blocks";
import { toDayNumber } from "../dates";

const d = toDayNumber;
const berlin = { lat: 52.52, lng: 13.405 };
const req = (over: Partial<PeopleRequest> = {}): PeopleRequest => ({
  checkIn: d("2027-01-10"), checkOut: d("2027-02-10"), guests: 1, roomType: "either",
  maxBudgetCents: 90_000, budgetPeriod: "month", currency: "EUR", cityLat: 52.52, cityLng: 13.405, ...over,
});

describe("matchPeople (Explore → People)", () => {
  it("lists everyone nearby when the host gives no dates", () => {
    const hamburg = req({ cityLat: 53.55, cityLng: 9.99 });
    const { exact, near } = matchPeople([req(), hamburg], { near: berlin });
    expect(exact).toHaveLength(1);
    expect(near).toHaveLength(0);
  });

  it("fits when the person's dates sit inside the host's", () => {
    const { exact } = matchPeople([req()], { checkIn: d("2027-01-01"), checkOut: d("2027-03-01") });
    expect(exact).toHaveLength(1);
  });

  it("makes overlapping dates a near match with the reason, and drops no overlap", () => {
    const { exact, near } = matchPeople([req(), req({ checkIn: d("2027-05-01"), checkOut: d("2027-06-01") })],
      { checkIn: d("2027-01-20"), checkOut: d("2027-03-01") });
    expect(exact).toHaveLength(0);
    expect(near).toHaveLength(1);
    expect(near[0].reasons[0]).toMatch(/^Your dates cover 21 of their 31 nights/);
  });

  it("compares budget and price over the person's own stay", () => {
    const window = { checkIn: d("2027-01-01"), checkOut: d("2027-03-01") };
    expect(matchPeople([req()], { ...window, priceCents: 90_000, pricePeriod: "month" }).exact).toHaveLength(1);
    const { near } = matchPeople([req()], { ...window, priceCents: 100_000, pricePeriod: "month" });
    expect(near[0].reasons[0]).toMatch(/^Budget .*under your price$/);
    // No budget given: nothing to compare.
    expect(matchPeople([req({ maxBudgetCents: null, budgetPeriod: null })],
      { ...window, priceCents: 100_000, pricePeriod: "month" }).exact).toHaveLength(1);
  });

  it("does not claim a price match across currencies in a People looking filter", () => {
    const criteria = { currency: "GBP", priceCents: 50000, pricePeriod: "month" as const };
    const missing = matchPeople([req()], criteria);
    expect(missing.exact).toHaveLength(0);
    expect(missing.near[0]).toMatchObject({ unknown: true });
    const date = new Date().toISOString().slice(0, 10);
    expect(matchPeople([req()], { ...criteria, exchangeRates: {
      source: "Frankfurter / ECB", rates: { GBP: { referenceDate: date, rate: .8 } },
    } }).exact).toHaveLength(1);
    expect(matchPeople([req()], { ...criteria, priceCents: null }).exact).toHaveLength(1);
  });

  it("includes one and two people under a limit of two, and any size without a limit", () => {
    const requests = [1, 2, 3].map(guests => req({ guests }));
    expect(matchPeople(requests, { guests: 2 }).exact.map(({ request }) => request.guests)).toEqual([1, 2]);
    expect(matchPeople(requests, { guests: null }).exact).toHaveLength(3);
  });

  it("excludes incompatible type and party size", () => {
    const shared = req({ roomType: "shared" });
    expect(matchPeople([shared], { roomType: "whole_flat" }).exact).toHaveLength(0);
    expect(matchPeople([req()], { roomType: "whole_flat" }).exact).toHaveLength(1);
    expect(matchPeople([req({ guests: 3 })], { guests: 2 })).toEqual({ exact: [], near: [] });
  });
});

describe("requested dates and home availability", () => {
  const block = (startDay: number, endDay: number) => ({ startDay, endDay });

  it("counts unique nights in both overlapping requested periods and availability", () => {
    const search = req({ requestedPeriods: [block(1, 23), block(18, 40)] });
    const result = matchPeople([search], { availability: [block(1, 20), block(15, 35)] });
    expect(totalNights(requestPeriods(search))).toBe(39);
    expect(result.near[0]?.reasons.join(" ")).toContain("Your dates cover 34 of their 39 nights");
  });

  it("compares separate requested periods against any of the home's availability blocks", () => {
    const search = req({ requestedPeriods: [block(1, 8), block(20, 27)] });
    expect(totalNights(requestPeriods(search))).toBe(14);
    expect(matchPeople([search], { availability: [block(20, 27)] }).exact[0]?.request).toBe(search);
    expect(matchPeople([search], { availability: [block(1, 8), block(20, 27)] }).exact).toHaveLength(1);
  });

  it("preserves flexible move-in preferences without treating unoffered nights as available", () => {
    const search = { ...req({ requestedPeriods: [block(1, 8)] }), datesFlexible: true };
    const result = matchPeople([search], { availability: [block(2, 8)] });
    expect(result.near[0]?.request.datesFlexible).toBe(true);
    expect(result.near[0]?.reasons.join(" ")).toContain("Your dates cover 6 of their 7 nights");
  });

  it("does not count the checkout date when availability starts on that day", () => {
    const search = req({ requestedPeriods: [block(1, 8)] });
    expect(matchPeople([search], { availability: [block(8, 15)] })).toEqual({ exact: [], near: [] });
  });
});
