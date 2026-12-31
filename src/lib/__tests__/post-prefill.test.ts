import { describe, expect, it } from "vitest";
import { postFormHref, postPrefillQuery, readPostPrefill, searchPostHref } from "../post-prefill";
import { gateLinks, prefillGateHref } from "../member-gate";
import { criteriaForListing, ownCoveringSearch } from "../people-search";
import { toDayNumber } from "../dates";

const berlin = {
  place: "Berlin, Germany", city: "Berlin", country: "DE", lat: "52.51739", lng: "13.39513",
  checkIn: "2027-01-01", checkOut: "2027-01-31", guests: "2", maxPrice: "900", budgetUnit: "month", roomType: "shared",
};

describe("post prefill", () => {
  it("keeps the quick-start values", () => {
    const p = readPostPrefill(berlin);
    expect(p).toMatchObject({
      place: "Berlin, Germany", city: "Berlin", country: "DE", near: { lat: 52.51739, lng: 13.39513 },
      from: toDayNumber("2027-01-01"), until: toDayNumber("2027-01-31"), guests: 2,
      price: { amount: 900, period: "month" }, roomType: "shared",
    });
  });

  it("carries a decimal budget, supported currency and swap preference into a search draft", () => {
    const query = postPrefillQuery({ ...berlin, maxPrice: "850.25", budgetCurrency: "USD", swap: "1" });
    expect(readPostPrefill(Object.fromEntries(new URLSearchParams(query)))).toMatchObject({
      price: { amount: 850.25, period: "month" },
      searchBudgetCurrency: "USD",
      searchSwap: true,
    });
    expect(readPostPrefill({ ...berlin, budgetCurrency: "invalid" })).not.toHaveProperty("searchBudgetCurrency");
    expect(readPostPrefill({ ...berlin, swap: "yes" })).not.toHaveProperty("searchSwap");
  });

  it("preserves compatible preferred neighbourhoods and occupancy", () => {
    const query = postPrefillQuery({ ...berlin, districts: "kreuzberg|Kreuzberg|<script>", guests: "3" });
    expect(readPostPrefill(new URLSearchParams(query))).toMatchObject({
      searchAreas: ["Kreuzberg"], guests: 3,
    });
    expect(readPostPrefill({ districts: "Kreuzberg" })).not.toHaveProperty("searchAreas");
  });

  it("drops anything unknown or malformed", () => {
    const q = new URLSearchParams(postPrefillQuery({
      ...berlin, next: "https://evil.example", bbox: "1,2,3,4", place: "<script>x</script>Lisbon",
      country: "Germany", lat: "999", guests: "50", budgetUnit: "year", roomType: "castle",
      checkIn: "2027-02-01", checkOut: "2027-01-01",
    }));
    expect(q.get("next")).toBeNull();
    expect(q.get("bbox")).toBeNull();
    expect(q.get("place")).toBe("scriptx/scriptLisbon");
    expect(q.get("country")).toBeNull();
    expect(q.get("lat")).toBeNull();
    expect(q.get("guests")).toBeNull();
    expect(q.get("budgetUnit")).toBe("night");
    expect(q.get("roomType")).toBeNull();
    expect(q.get("checkIn")).toBeNull();
  });

  it("needs a city for a price, like the search", () => {
    expect(readPostPrefill({ maxPrice: "50" }).price).toBeNull();
  });

  it("builds the form links, empty when nothing is filled", () => {
    expect(postFormHref({})).toBe("/new");
    expect(searchPostHref({})).toBe("/requests/new");
    expect(postFormHref({ guests: "3" })).toBe("/new?guests=3");
  });

  it("sends visitors through sign-in back into the filled-in form", () => {
    const href = prefillGateHref("share", new URLSearchParams({ guests: "2", roomType: "whole_flat", evil: "1" }));
    expect(href).toBe("/members-only?to=share&guests=2&roomType=whole_flat");
    const gate = gateLinks("share", { guests: "2", roomType: "whole_flat", next: "//evil.example" });
    expect(gate.path).toBe("/new?guests=2&roomType=whole_flat");
    expect(gate.signIn).toBe(`/sign-in?${new URLSearchParams({ next: "/new?guests=2&roomType=whole_flat" })}`);
    expect(gateLinks("search", { checkIn: "2027-01-01", checkOut: "2027-01-05" }).path)
      .toBe("/requests/new?checkIn=2027-01-01&checkOut=2027-01-05");
  });
});

describe("new home as a host's search", () => {
  it("uses its place, all free stretches, size, type and first rate", () => {
    const c = criteriaForListing({
      lat: 52.5, lng: 13.4, currency: "EUR", maxGuests: 2, roomType: "whole_flat",
      blocks: [{ startDay: 20, endDay: 30 }, { startDay: 5, endDay: 10 }],
      priceNightCents: null, priceWeekCents: 30000, priceMonthCents: 90000,
    });
    expect(c).toMatchObject({
      availability: [{ startDay: 20, endDay: 30 }, { startDay: 5, endDay: 10 }],
      checkIn: 5, checkOut: 10, guests: 2, near: { lat: 52.5, lng: 13.4 },
      priceCents: 30000, pricePeriod: "week", currency: "EUR", roomType: "whole_flat",
      prices: { priceWeekCents: 30000, priceMonthCents: 90000 },
    });
  });
});

describe("own search post covering a search", () => {
  const own = [{ id: 1, city: "Berlin", cityLat: 52.52, cityLng: 13.405, checkIn: 10, checkOut: 20 }];
  it("finds one with the same city and overlapping dates", () => {
    expect(ownCoveringSearch(own, { city: "berlin", near: null, checkIn: 15, checkOut: 25 })?.id).toBe(1);
    expect(ownCoveringSearch(own, { city: null, near: { lat: 52.5, lng: 13.4 }, checkIn: 1, checkOut: 11 })?.id).toBe(1);
  });
  it("ignores other cities and dates that only touch", () => {
    expect(ownCoveringSearch(own, { city: "Lisbon", near: { lat: 38.7, lng: -9.1 }, checkIn: 15, checkOut: 25 })).toBeNull();
    expect(ownCoveringSearch(own, { city: "Berlin", near: null, checkIn: 20, checkOut: 25 })).toBeNull();
  });

  it("carries a flexible period or an open start from Explore", () => {
    const again = (raw: Record<string, string>) => readPostPrefill(new URLSearchParams(postPrefillQuery(raw)));
    expect(again({ when: "length", length: "1", lengthUnit: "month", earliest: "2027-02-01", latest: "2027-04-30" }).stay)
      .toEqual({ amount: 1, unit: "month", moveIn: null, earliest: toDayNumber("2027-02-01"), latest: toDayNumber("2027-04-30") });
    expect(again({ when: "from", earliest: "2027-02-01" }).openStart).toBe(toDayNumber("2027-02-01"));
    expect(again({ when: "length", length: "1", lengthUnit: "month", earliest: "2027-02-01", latest: "2027-02-05" })).not.toHaveProperty("stay");
    expect(again({ checkIn: "2027-02-01", checkOut: "2027-03-01" })).not.toHaveProperty("stay");
  });
});
