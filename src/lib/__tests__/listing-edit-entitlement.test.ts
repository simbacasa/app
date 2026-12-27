import { describe, expect, it } from "vitest";
import { toDayNumber } from "../dates";
import { comparableCopy, keepsLaunchOffer, keepsLaunchSearch, limitedTextCorrection } from "../listing-edit-entitlement";
import type { FullListing } from "../listings";
import type { ListingInput, RequestInput } from "../validation";

it("measures a correction on what the member changed, not on the address that saving removed", () => {
  // An older post has the address in its title. The member fixes a typo, and saving removes the address.
  const before = "Sunny rom at Weserstraße 58, Neukölln";
  const after = "Sunny room at [address removed], Neukölln";
  expect(limitedTextCorrection(comparableCopy(before, ["Weserstraße 58"]), after)).toBe(true);
  expect(limitedTextCorrection(comparableCopy(before), after)).toBe(false);
});

it("prepares old text with the same address rules as new text", () => {
  expect(comparableCopy("Adresse: Weserstraße 58\nSunny room")).toBe("[address removed]\nSunny room");
  expect(comparableCopy(null, ["Weserstraße 58"])).toBeNull();
});

describe("a free launch post stays free while it is the same post", () => {
  const day = (value: string) => toDayNumber(value);
  const offer = (city: string, ends: string[], openEndedStart: string | null = null) => ({
    publicLocation: { city, country: "DE" }, blocks: ends.map((end) => ({ start: "2027-03-01", end })), openEndedStart,
  }) as unknown as ListingInput;
  const search = (city: string, checkOut: string | null) => ({ city, country: "DE", checkOut }) as unknown as RequestInput;
  const dated = { city: "Leipzig", country: "DE", openEndedStartDay: null,
    blocks: [{ startDay: day("2027-03-01"), endDay: day("2027-04-01") }] } as unknown as FullListing;
  const open = { ...dated, openEndedStartDay: day("2027-03-01"), blocks: [] };

  it("covers homes", () => {
    expect(keepsLaunchOffer(dated, offer("leipzig", ["2027-04-01"]))).toBe(true);
    expect(keepsLaunchOffer(dated, offer("Leipzig", ["2027-03-20"]))).toBe(true);
    expect(keepsLaunchOffer(dated, offer("Hamburg", ["2027-04-01"]))).toBe(false);
    expect(keepsLaunchOffer(dated, offer("Leipzig", ["2027-03-20", "2027-04-02"]))).toBe(false);
    expect(keepsLaunchOffer(dated, offer("Leipzig", [], "2027-03-01"))).toBe(false);
    expect(keepsLaunchOffer(open, offer("Leipzig", [], "2027-05-01"))).toBe(true);
    expect(keepsLaunchOffer(open, offer("Leipzig", ["2027-09-01"]))).toBe(true);
  });

  it("covers searches", () => {
    const before = { city: "Berlin", country: "DE", checkOut: day("2027-04-01") };
    expect(keepsLaunchSearch(before, search("Berlin", "2027-04-01"))).toBe(true);
    expect(keepsLaunchSearch(before, search("Berlin", "2027-04-02"))).toBe(false);
    expect(keepsLaunchSearch(before, search("Berlin", null))).toBe(false);
    expect(keepsLaunchSearch(before, search("Hamburg", "2027-04-01"))).toBe(false);
    expect(keepsLaunchSearch({ ...before, checkOut: null }, search("Berlin", null))).toBe(true);
  });
});
