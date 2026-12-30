import { expect, it } from "vitest";
import { addPlaces, loadPopularPlaces, popularMatches, startingWith } from "@/lib/city-suggestions";
import popularCities from "@/lib/popular-cities.json";

const labels = (query: string) => startingWith(popularCities, query).map(city => city.label);

it("offers popular cities from the first letters, in any spelling", () => {
  expect(labels("Ber")[0]).toBe("Berlin, Germany");
  expect(labels("berlin, germany")).toEqual(["Berlin, Germany"]);
  expect(labels("münchen")).toEqual(["Munich, Germany"]);
  expect(labels("Sao P")).toEqual(["São Paulo, Brazil"]);
  expect(labels("B")).toEqual([]);
  expect(labels("lin")).toEqual(["Linz, Austria", "Lindau (Bodensee), Germany"]);
});

it("offers smaller towns after the big cities", () => {
  expect(labels("Celle")).toEqual(["Celle, Germany"]);
  expect(labels("Konstanz")).toEqual(["Constance, Germany"]);
  expect(labels("Ubud")).toEqual(["Ubud District, Indonesia"]);
  expect(labels("Lu")[0]).toBe("Lübeck, Germany");
});

it("puts a full name before longer ones", () => {
  const city = (name: string) => ({ ...popularCities[0], name, label: `${name}, Germany` });
  expect(startingWith([city("Essenheim"), city("Essen")], "essen").map(({ name }) => name)).toEqual(["Essen", "Essenheim"]);
});

it("keeps what is on screen in place and adds other places of the same name", () => {
  const berlin = popularCities[0];
  const elsewhere = { ...berlin, label: "Berlin, United States", country: "US", lat: 44.47, lng: -71.18 };
  expect(addPlaces([berlin], [elsewhere, { ...berlin, lat: berlin.lat + .01 }])).toEqual([berlin, elsewhere]);
});

it("hands over a popular city without its other spellings", () => {
  expect(popularMatches(popularCities, "münchen")).toEqual([expect.not.objectContaining({ aliases: expect.anything() })]);
});

it("offers islands and regions where asked, but not in the posting forms", async () => {
  const bali = (places: Awaited<ReturnType<typeof loadPopularPlaces>>) => popularMatches(places, "Bali").map(({ label, region }) => ({ label, region }));
  expect(bali(await loadPopularPlaces(true))[0]).toEqual({ label: "Bali, Indonesia", region: true });
  expect(bali(await loadPopularPlaces())).toEqual([]);
});
