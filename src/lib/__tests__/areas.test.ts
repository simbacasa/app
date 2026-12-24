import { expect, it } from "vitest";
import { areasFor, findArea } from "../areas";
import { sphericalDistanceM } from "../search-distance";

it.each([
  ["Berlin", "DE", 52.52, 13.405, 15], ["Barcelona", "ES", 41.383, 2.177, 10], ["Lisbon", "PT", 38.71, -9.14, 10],
  ["Paris", "FR", 48.857, 2.352, 10], ["Amsterdam", "NL", 52.373, 4.892, 10], ["London", "GB", 51.507, -0.128, 15],
  ["New York", "US", 40.713, -74.006, 25],
] as const)("has a middle inside %s for each of its neighbourhoods", (city, country, lat, lng, km) => {
  const areas = areasFor(city, country);
  expect(areas.length).toBeGreaterThan(10);
  for (const name of areas) {
    const area = findArea(city, country, name)!;
    expect(area.name).toBe(name);
    expect(sphericalDistanceM(area, { lat, lng }), name).toBeLessThan(km * 1000);
  }
});

it("finds a neighbourhood however its name is typed, and only in its own city", () => {
  expect(findArea("berlin", "de", " neukölln ")).toEqual({ name: "Neukölln", lat: 52.4811, lng: 13.4354 });
  expect(findArea("Hamburg", "DE", "Neukölln")).toBeNull();
  expect(findArea("Berlin", "DE", "Weserstraße 10")).toBeNull();
  expect(findArea("Berlin", "DE", null)).toBeNull();
  expect(areasFor("Hamburg", "DE")).toEqual([]);
});
