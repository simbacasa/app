import { expect, it } from "vitest";
import { looksLikeAddress, redactAddressLabelsAndCoordinates } from "../property-address";
import { listingSchema } from "../validation";

it("recognises a street address in short place text", () => {
  for (const place of ["Weserstraße 10", "12 Maple Street", "Rua Augusta 1", "Adresse: 25 Broadway", "52.51234, 13.41234"]) {
    expect(looksLikeAddress(place)).toBe(true);
  }
  for (const place of ["Neukölln", "Prenzlauer Berg", "Gràcia", "Kreuzberg 36"]) {
    expect(looksLikeAddress(place)).toBe(false);
  }
});

it("removes only labelled address lines and coordinates from running text", () => {
  expect(redactAddressLabelsAndCoordinates("Bright room\nAdresse: 25 Broadway\nPin 52.51234, 13.41234")).toBe(
    "Bright room\n[address removed]\nPin [coordinates removed]",
  );
  // Street patterns used to turn these into "Available [address removed] months" and the like.
  const everyday = [
    "Available during 3 months", "Free from spring 2027", "Offering 2 rooms in my flat",
    "2 rooms with a terrace and balcony", "10 minutes drive to the airport",
    "Close to Alexanderplatz, 2 bedrooms", "Reachable via U-Bahn line 8", "Arbeitsweg 20 Minuten",
  ];
  for (const text of everyday) expect(redactAddressLabelsAndCoordinates(text)).toBe(text);
});

it("requires a city and discards legacy address and coordinate fields before publication", () => {
  const post = {
    title: "Bright Berlin flat", description: "Address: Weserstraße 10\nBright flat in Neukölln",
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
  expect(parsed.description).toBe("[address removed]\nBright flat in Neukölln");
});
