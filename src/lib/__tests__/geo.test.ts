import { afterEach, expect, it, vi } from "vitest";
import { boxAround, geocodePublicLocation } from "../geo";

afterEach(() => vi.unstubAllGlobals());

it("produces a city-sized fallback bounding box", () => {
  const box = boxAround(52.52, 13.405);
  expect(box.north - box.south).toBeCloseTo(30 / 111, 3);
  expect(box.east).toBeGreaterThan(13.405);
});

it("uses the city centre and skips a lookup for unrecognised neighbourhood text", async () => {
  const fetchCity = vi.fn(async () => Response.json({ features: [{
    geometry: { coordinates: [13.405, 52.52] },
    properties: { name: "Berlin", countrycode: "DE", osm_type: "R", osm_id: 62422 },
  }] }));
  vi.stubGlobal("fetch", fetchCity);
  expect(await geocodePublicLocation({ city: "Berlin", country: "DE", neighbourhood: "Weserstraße 10" }))
    .toMatchObject({ ok: true, result: { lat: 52.52, lng: 13.405, displayName: "Berlin", publicLocation: { neighbourhood: null } } });
  expect(fetchCity).toHaveBeenCalledTimes(1);
});

it("accepts a known neighbourhood result without using a street or house number", async () => {
  const fetchPlaces = vi.fn()
    .mockResolvedValueOnce(Response.json({ features: [{
      geometry: { coordinates: [13.405, 52.52] },
      properties: { name: "Berlin", countrycode: "DE" },
    }] }))
    .mockResolvedValueOnce(Response.json({ features: [{
      geometry: { coordinates: [13.42, 52.47] },
      properties: { name: "Neukölln", countrycode: "DE", street: "Weserstraße", housenumber: "10", osm_key: "place", osm_value: "suburb" },
    }, {
      geometry: { coordinates: [13.45, 52.48] },
      properties: { name: "Neukölln", countrycode: "DE", osm_key: "place", osm_value: "suburb" },
    }] }));
  vi.stubGlobal("fetch", fetchPlaces);
  expect(await geocodePublicLocation({ city: "Berlin", country: "DE", neighbourhood: "Neukölln" }))
    .toMatchObject({ ok: true, result: { lat: 52.48, lng: 13.45, displayName: "Neukölln, Berlin" } });
});
