import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { boxAround, geocodeOfferEditLocation, geocodePublicLocation, lookupPlaceSuggestions } from "../geo";
import { listingSchema } from "../validation";
import * as a from "./geoapify-answers";

beforeEach(() => vi.stubEnv("GEOAPIFY_API_KEY", "test-key"));
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

const answer = (answers: Parameters<typeof a.geoapify>[0]) => {
  const fetchPlaces = vi.fn(a.geoapify(answers));
  vi.stubGlobal("fetch", fetchPlaces);
  return fetchPlaces;
};
const labels = async (query: string, destinations = false) => {
  const lookup = await lookupPlaceSuggestions(query, 6, destinations);
  return lookup.ok ? lookup.places.map(place => place.label) : lookup;
};

it("produces a city-sized fallback bounding box", () => {
  const box = boxAround(52.52, 13.405);
  expect(box.north - box.south).toBeCloseTo(30 / 111, 3);
  expect(box.east).toBeGreaterThan(13.405);
});

it("puts the well-known city first while a name is half typed, and drops the full-name search's guesses", async () => {
  answer({ typeAhead: [a.berlin], fullName: [a.chambery, a.ber] });
  expect(await labels("Ber")).toEqual(["Berlin, Germany", "Ber, Mali"]);
});

it("finds a city only the full-name search knows, with or without accents and country", async () => {
  answer({ typeAhead: [a.sanJoseCalifornia], fullName: [a.sanJoseCostaRica] });
  expect(await labels("San Jose")).toEqual(["San Jose, United States", "San José, Costa Rica"]);
  expect(await labels("San José, Costa Rica")).toEqual(["San José, Costa Rica", "San Jose, United States"]);
});

it("knows a city by its local name and shows the English one", async () => {
  answer({ typeAhead: [a.cologne] });
  expect(await labels("Köln")).toEqual(["Cologne, Germany"]);
  answer({ typeAhead: [a.chiangMai] });
  expect(await labels("Chiang")).toEqual(["Chiang Mai, Thailand"]);
});

it("ranks a city's own name above the same name in another language", async () => {
  answer({ typeAhead: [a.lyon], fullName: [a.lyon, a.leon] });
  expect(await labels("Leon")).toEqual(["León, Spain", "Lyon, France"]);
});

it("offers a city once when the two searches know it by different IDs", async () => {
  answer({ typeAhead: [a.portoPoint], fullName: [a.portoArea] });
  expect(await lookupPlaceSuggestions("Porto")).toMatchObject({ ok: true, places: [{ label: "Porto, Portugal", providerId: a.PORTO_ID }] });
  expect(await labels("Porto")).toHaveLength(1);
});

it("tells apart cities with the same name in one country", async () => {
  answer({ fullName: [a.parisFrance, a.otherParis] });
  expect(await labels("Paris")).toEqual(["Paris, Ile-de-France, France", "Paris, Nouvelle-Aquitaine, France"]);
});

it("offers regions in Explore only", async () => {
  answer({ typeAhead: [a.gothenburg], fullName: [a.goa] });
  expect(await labels("Goa", true)).toEqual(["Goa, India", "Gothenburg, Sweden"]);
  expect(await labels("Goa")).toEqual(["Gothenburg, Sweden"]);
});

it("asks nothing for an address or without a key", async () => {
  const fetchPlaces = answer({ typeAhead: [a.berlin] });
  expect(await labels("Weserstraße 10")).toEqual([]);
  vi.stubEnv("GEOAPIFY_API_KEY", "");
  expect(await labels("Berlin")).toEqual({ ok: false, reason: "missing_key" });
  expect(fetchPlaces).not.toHaveBeenCalled();
});

it("confirms the picked city by its ID and keeps the ID older homes already use", async () => {
  const fetchPlaces = answer({ byId: a.details("Köln", "Cologne", "de", 50.938361, 6.959974, 62578) });
  expect(await geocodePublicLocation({ city: "Cologne", country: "DE", providerId: a.COLOGNE_ID, neighbourhood: null })).toMatchObject({
    ok: true, result: { city: "Cologne", country: "DE", lat: 50.938361, lng: 6.959974, publicLocation: { cityProviderId: "osm:R:62578" } },
  });
  expect(fetchPlaces).toHaveBeenCalledTimes(1);
  expect(fetchPlaces.mock.calls[0][0].searchParams.get("id")).toBe(a.COLOGNE_ID);
});

it("uses a known neighbourhood's middle and ignores any other text", async () => {
  answer({ byId: a.berlinDetails });
  const city = { city: "Berlin", country: "DE", providerId: a.BERLIN_ID };
  expect(await geocodePublicLocation({ ...city, neighbourhood: "Neukölln" }))
    .toMatchObject({ ok: true, result: { lat: 52.4811, lng: 13.4354, displayName: "Neukölln, Berlin", publicLocation: { cityLat: 52.5173885 } } });
  expect(await geocodePublicLocation({ ...city, neighbourhood: "Weserstraße 10" }))
    .toMatchObject({ ok: true, result: { lat: 52.5173885, displayName: "Berlin", publicLocation: { neighbourhood: null } } });
});

it("refuses an ID that is in another country, not a town, or unknown", async () => {
  const input = { city: "Berlin", country: "DE", providerId: a.BERLIN_ID, neighbourhood: null };
  for (const byId of [a.details("Porto", "Porto", "pt", 41.15, -8.61, 1), a.details("Café", undefined, "de", 52.5, 13.4, 1, ["catering.cafe"]), { features: [] }]) {
    answer({ byId });
    expect(await geocodePublicLocation(input)).toMatchObject({ ok: false, reason: "not_found" });
  }
  vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 400 })));
  expect(await geocodePublicLocation(input)).toMatchObject({ ok: false, reason: "not_found" });
  vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 429 })));
  expect(await geocodePublicLocation(input)).toMatchObject({ ok: false, reason: "unavailable" });
});

it("finds the city again by name when only the neighbourhood of a home changes", async () => {
  const fetchPlaces = answer({ fullName: [a.otherParis, a.parisFrance], byId: a.details("Paris", "Paris", "fr", 48.8534951, 2.3483915, 7444) });
  const home = { city: "Paris", country: "FR", neighbourhood: null, lat: 48.85, lng: 2.35, cityProviderId: "osm:R:7444" };
  expect(await geocodeOfferEditLocation({ city: "Paris", country: "FR", neighbourhood: "Le Marais" }, home))
    .toMatchObject({ ok: true, result: { city: "Paris", publicLocation: { cityProviderId: "osm:R:7444" } } });
  expect(fetchPlaces.mock.calls.at(-1)![0].searchParams.get("id")).toBe(a.PARIS_ID);
  // A new home can't be placed in "a" Paris.
  expect(await geocodePublicLocation({ city: "Paris", country: "FR", neighbourhood: null })).toMatchObject({ ok: false, reason: "not_found" });
});

it("retains a validated offer location during an outage", async () => {
  const unavailable = vi.fn(async () => new Response(null, { status: 503 }));
  vi.stubGlobal("fetch", unavailable);
  const city = { city: "Hamburg", country: "DE", neighbourhood: null };
  const existing = { ...city, lat: 53.55, lng: 10, cityProviderId: "R62422" };

  expect(await geocodeOfferEditLocation(city, existing)).toMatchObject({
    ok: true, result: { reuseStored: true, lat: 53.55, lng: 10 },
  });
  expect(unavailable).not.toHaveBeenCalled();
  expect(await geocodeOfferEditLocation({ ...city, city: "Bremen" }, existing))
    .toMatchObject({ ok: false, reason: "unavailable" });
  expect(await geocodeOfferEditLocation(city, { ...existing, lat: NaN }))
    .toMatchObject({ ok: false, reason: "unavailable" });
});

it("accepts the IDs of old and new suggestions in the form, and nothing else", () => {
  const issues = (providerId: string) => listingSchema.safeParse({ publicLocation: { city: "Berlin", country: "DE", providerId, neighbourhood: null } })
    .error?.issues.filter(issue => issue.path[0] === "publicLocation");
  expect(issues(a.BERLIN_ID)).toEqual([]);
  expect(issues("osm:R:62422")).toEqual([]);
  expect(issues("https://example.com/?a=b")).toHaveLength(1);
});

it("keeps, moves and removes the circle around a home's street", async () => {
  const fetchPlaces = answer({ fullName: [a.berlin], byId: a.berlinDetails });
  const circle = { lat: 52.5, lng: 13.42 };
  const city = { city: "Berlin", country: "DE", neighbourhood: "Kreuzberg" };
  const around = { ...city, ...circle, cityProviderId: "osm:R:62422", aroundStreet: true };
  const plain = { ...city, lat: 52.4976, lng: 13.4119, cityProviderId: "osm:R:62422" };
  const edit = (change: object, stored: object = around) =>
    geocodeOfferEditLocation({ ...city, ...change }, stored as typeof around);

  expect(await edit({ streetArea: circle })).toMatchObject({ ok: true, result: { ...circle, aroundStreet: true, reuseStored: true } });
  expect(await edit({ streetArea: null }, plain)).toMatchObject({ ok: true, result: { lat: 52.4976, reuseStored: true } });
  expect(fetchPlaces).not.toHaveBeenCalled();
  // Another neighbourhood keeps the street.
  expect(await edit({ neighbourhood: "Mitte" })).toMatchObject({ ok: true, result: { ...circle, aroundStreet: true, publicLocation: { neighbourhood: "Mitte" } } });
  expect(await edit({ streetArea: null })).toMatchObject({ ok: true, result: { lat: 52.4976, lng: 13.4119, aroundStreet: false } });
  expect(await edit({ streetArea: { lat: 52.49, lng: 13.4 } }, plain)).toMatchObject({ ok: true, result: { lat: 52.49, lng: 13.4, aroundStreet: true } });
  expect(await edit({ streetArea: { lat: 48.1, lng: 11.6 } })).toMatchObject({ ok: false, reason: "not_found" });
});
