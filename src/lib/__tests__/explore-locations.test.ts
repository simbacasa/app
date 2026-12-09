import { describe, expect, it } from "vitest";
import { continentOf, inPicked, locationOptions, readPicked } from "../explore-locations";

const places = [
  { country: "DE", city: "Berlin" }, { country: "DE", city: "Berlin" }, { country: "DE", city: "Hamburg" },
  { country: "PT", city: "Lisbon" }, { country: "US", city: "New York" },
];

describe("Explore location filter", () => {
  it("lists only places with posts, with counts, busiest first", () => {
    const o = locationOptions(places, { continent: null, country: null, city: null });
    expect(o.continents).toEqual([
      { value: "EU", label: "Europe", count: 4 }, { value: "NA", label: "North America", count: 1 },
    ]);
    expect(o.countries).toEqual([]);
    expect(o.cities).toEqual([]);
  });

  it("cascades continent → country → city", () => {
    const picked = readPicked({ continent: "EU", country: "de", city: "berlin" }, places);
    expect(picked).toEqual({ continent: "EU", country: "DE", city: "Berlin" });
    const o = locationOptions(places, picked);
    expect(o.countries.map((c) => [c.value, c.count])).toEqual([["DE", 3], ["PT", 1]]);
    expect(o.cities.map((c) => [c.value, c.count])).toEqual([["Berlin", 2], ["Hamburg", 1]]);
  });

  it("drops what doesn't exist or doesn't match", () => {
    expect(readPicked({ country: "FR" }, places)).toEqual({ continent: null, country: null, city: null });
    expect(readPicked({ continent: "AS" }, places).continent).toBeNull();
    expect(readPicked({ city: "Berlin" }, places).city).toBeNull();
    // A country puts its own continent in, whatever the URL said.
    expect(readPicked({ continent: "NA", country: "DE" }, places).continent).toBe("EU");
  });

  it("filters posts by the picked place", () => {
    const eu = readPicked({ continent: "EU" }, places);
    expect(places.filter((p) => inPicked(p, eu))).toHaveLength(4);
    expect(inPicked({ country: "DE", city: "Hamburg" }, readPicked({ country: "DE", city: "Berlin" }, places))).toBe(false);
    expect(continentOf("zz")).toBe("XX");
  });
});
