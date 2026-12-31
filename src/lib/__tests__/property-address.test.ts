import { expect, it } from "vitest";
import { looksLikeAddress, plainAddresses, redactAddressLabelsAndCoordinates } from "../property-address";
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
    roomType: "whole_flat", flatmateCount: null, maxGuests: 2, flintaOnly: false, depositCents: 0,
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

it("finds plainly written addresses in running text", () => {
  const written: [string, string][] = [
    ["The flat is at Weserstraße 58, ring at Müller", "Weserstraße 58"],
    ["Weserstr. 12", "Weserstr. 12"], ["wir wohnen in der weserstr 17.", "weserstr 17"],
    ["Karl-Marx-Straße 9a in Neukölln", "Karl-Marx-Straße 9a"], ["Torgauer Straße 7-9", "Torgauer Straße 7-9"],
    ["Kottbusser Damm 5, 2 rooms", "Kottbusser Damm 5"], ["Sonnenallee 101", "Sonnenallee 101"], ["Berlin,Weserstraße 58", "Weserstraße 58"],
    ["Home at 221b Baker Street with a garden", "221b Baker Street"], ["12 Maple St.", "12 Maple St."],
    ["Come to 14 Rue de la Roquette", "14 Rue de la Roquette"], ["Via Roma 12", "Via Roma 12"],
    ["Calle de Alcalá, 40", "Calle de Alcalá, 40"], ["Rua Augusta 1", "Rua Augusta 1"],
  ];
  for (const [text, address] of written) expect(plainAddresses(text)).toEqual([address]);
});

it("leaves everyday text, counts and dates alone", () => {
  for (const text of [
    "Available during 3 months", "Free from spring 2027", "Offering 2 rooms in my flat",
    "2 rooms with a terrace and balcony", "10 minutes drive to the airport", "3 Rooms Near Baker Street",
    "Close to Alexanderplatz, 2 bedrooms", "Alexanderplatz 5 minutes", "Reachable via U-Bahn line 8",
    "Via U-Bahn 8", "Arbeitsweg 20 Minuten", "Arbeitsweg 20", "Weserstraße 2 Zimmer", "Weserstraße 3-Zimmer-Wohnung",
    "Sonnenallee 5 Gehminuten", "Ab Sonnenallee 1. Januar", "Weserstraße 1.2.2027", "2 Bedrooms In Mitte", "Kreuzberg 36",
    "Eberswalder Straße 2 stops away", "Via Airbnb 3 nights", "Stellplatz 1", "Weserstraße 2027",
  ]) expect(plainAddresses(text)).toEqual([]);
});
