import { expect, it } from "vitest";
import { redactPropertyAddress } from "../property-address";
import { listingSchema } from "../validation";

it("redacts residential details while retaining place and stay information", () => {
  expect(redactPropertyAddress("Weserstraße 10, Neukölln\n12 Maple Street, London\nRua Augusta 1, Lisbon\nAvailable for 14 nights")).toBe(
    "[address removed], Neukölln\n[address removed], London\n[address removed], Lisbon\nAvailable for 14 nights",
  );
  expect(redactPropertyAddress("Adresse: 25 Broadway\n52.51234, 13.41234")).toBe("[address removed]\n[coordinates removed]");
});

it("requires a city and discards legacy address and coordinate fields before publication", () => {
  const post = {
    title: "Bright Berlin flat", description: "Weserstraße 10, Neukölln",
    address: "Weserstraße 10", lat: 52.51234, lng: 13.41234,
    priceNightCents: 5000, priceWeekCents: null, priceMonthCents: null,
    roomType: "whole_flat", flatmateCount: null, flintaOnly: false, depositCents: 0,
    minNights: null, maxNights: null, blocks: [{ start: "2027-01-01", end: "2027-02-01" }],
    flexibleDays: [], photoKeys: [],
  };
  expect(listingSchema.safeParse(post).success).toBe(false);
  const parsed = listingSchema.parse({ ...post, publicLocation: { city: "Berlin", country: "DE", neighbourhood: "Neukölln" } });
  expect(parsed).not.toHaveProperty("address");
  expect(parsed).not.toHaveProperty("lat");
  expect(parsed).not.toHaveProperty("lng");
  expect(parsed.description).toBe("[address removed], Neukölln");
});
