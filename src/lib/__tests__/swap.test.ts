import { describe, it, expect } from "vitest";
import { findBothWays, rangesOverlap, distanceM, firstName, type SwapOffer, type HostSearch } from "../swap";
import { toDayNumber } from "../dates";

const d = toDayNumber;
const BERLIN = { lat: 52.52, lng: 13.405 };
const POTSDAM = { lat: 52.39, lng: 13.065 }; // ~27 km from the centre
const LISBON = { lat: 38.72, lng: -9.14 };

/** Anna offers her Berlin flat; she wants Lisbon 1–20 Jan. */
const stay = { checkIn: d("2027-01-01"), checkOut: d("2027-01-20") };
const offer: SwapOffer = { listingId: 1, city: "Berlin", ...BERLIN, ...stay };

function search(over: Partial<HostSearch> = {}): HostSearch {
  return {
    listingId: 10, hostFirstName: "Cleo", city: "Berlin",
    cityLat: BERLIN.lat, cityLng: BERLIN.lng,
    checkIn: d("2027-01-05"), checkOut: d("2027-01-25"), ...over,
  };
}

describe("rangesOverlap (half-open)", () => {
  it("overlaps when they share a night", () => {
    expect(rangesOverlap({ checkIn: 1, checkOut: 5 }, { checkIn: 4, checkOut: 9 })).toBe(true);
  });
  it("does not overlap when one ends the day the other starts", () => {
    expect(rangesOverlap({ checkIn: 1, checkOut: 5 }, { checkIn: 5, checkOut: 9 })).toBe(false);
  });
});

describe("distanceM", () => {
  it("is about 2,300 km from Berlin to Lisbon", () => {
    expect(distanceM(BERLIN, LISBON) / 1000).toBeGreaterThan(2200);
    expect(distanceM(BERLIN, LISBON) / 1000).toBeLessThan(2400);
  });
  it("is zero for the same point", () => {
    expect(distanceM(BERLIN, BERLIN)).toBe(0);
  });
});

describe("findBothWays", () => {
  it("matches a host looking where my place is, at overlapping dates", () => {
    const found = findBothWays([offer], [search()], stay);
    expect(found).toHaveLength(1);
    expect(found[0].listingId).toBe(10);
    expect(found[0].reason).toBe("Cleo is looking for a place in Berlin, 5 Jan to 25 Jan 2027. Your place is there.");
  });

  it("ignores a host looking somewhere else", () => {
    expect(findBothWays([offer], [search({ city: "Lisbon", cityLat: LISBON.lat, cityLng: LISBON.lng })], stay)).toEqual([]);
  });

  it("uses the same 25 km radius as a posted search", () => {
    expect(findBothWays([offer], [search({ city: "Potsdam", cityLat: POTSDAM.lat, cityLng: POTSDAM.lng })], stay)).toEqual([]);
    const nearby = { lat: 52.45, lng: 13.3 }; // ~10 km
    expect(findBothWays([offer], [search({ cityLat: nearby.lat, cityLng: nearby.lng })], stay)).toHaveLength(1);
  });

  it("ignores dates that don't overlap the stay", () => {
    expect(findBothWays([offer], [search({ checkIn: d("2027-01-20"), checkOut: d("2027-02-01") })], stay)).toEqual([]);
  });

  it("requires one night shared by both offers and the current search", () => {
    const oneNight = { ...offer, checkIn: d("2027-01-19") };
    const after = { ...offer, checkIn: d("2027-01-20"), checkOut: d("2027-01-21") };
    expect(findBothWays([oneNight], [search()], stay)).toHaveLength(1);
    expect(findBothWays([after], [search()], stay)).toEqual([]);
  });

  it("never matches my own place with itself", () => {
    expect(findBothWays([offer], [search({ listingId: 1 })], stay)).toEqual([]);
  });

  it("gives one reason per listing when the host has several searches", () => {
    const found = findBothWays([offer], [search(), search({ checkIn: d("2027-01-02"), checkOut: d("2027-01-10") })], stay);
    expect(found).toHaveLength(1);
  });

  it("needs a swap offer", () => {
    expect(findBothWays([], [search()], stay)).toEqual([]);
  });

  it("says 'This member' when there is no name", () => {
    expect(findBothWays([offer], [search({ hostFirstName: null })], stay)[0].reason).toMatch(/^This member is looking/);
  });
});

describe("firstName", () => {
  it("keeps only the first name", () => {
    expect(firstName("Ben Okafor")).toBe("Ben");
    expect(firstName("  ")).toBeNull();
    expect(firstName(null)).toBeNull();
  });
});
