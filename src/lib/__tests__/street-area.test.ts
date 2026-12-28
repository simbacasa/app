import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/streets/route";
import { sphericalDistanceM } from "../search-distance";
import { lookupStreetNumber, lookupStreets, streetArea } from "../street-area";
import { typedNumber } from "../street-suggestions";

vi.mock("@/lib/session", () => ({ requireUser: async () => ({ id: "host" }), authErrorResponse: () => null }));

const berlin = { city: "Berlin", country: "DE", lat: 52.5174, lng: 13.3951 };
/** A street running north to south, as Geoapify describes it. */
const street = (name: string, lat: number, lon: number, halfM: number | null, more: object = {}) => ({
  street: name, city: "Berlin", country_code: "de", lat, lon, result_type: "street",
  bbox: halfM === null ? undefined : { lat1: lat - halfM / 111_195, lat2: lat + halfM / 111_195, lon1: lon, lon2: lon }, ...more,
});
const answer = (...results: object[]) => {
  const fetchStreets = vi.fn<(url: URL, options: RequestInit) => Promise<Response>>(async () => Response.json({ results }));
  vi.stubGlobal("fetch", fetchStreets);
  return fetchStreets;
};
const streets = async (query = "Test", host = "host") => {
  const lookup = await lookupStreets(query, berlin, host);
  return lookup.ok ? lookup.streets : [];
};

beforeEach(() => {
  vi.stubEnv("GEOAPIFY_API_KEY", "test-key");
  vi.stubEnv("BETTER_AUTH_SECRET", "a secret for tests");
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

it("always has the whole street inside the circle, and never in its middle", () => {
  for (const lat of [0, 52.5, -33.9, 64.1]) for (const half of [0, 120, 250]) for (let host = 0; host < 300; host++) {
    const point = { lat, lng: 13.4 };
    const centre = streetArea(point, half, `host-${host}`, { ...berlin, street: "Teststraße" });
    const shift = sphericalDistanceM(point, centre);
    expect(shift).toBeGreaterThan(100);
    expect(shift + half).toBeLessThan(490);
  }
});

it("gives a host the same circle for the same street every time, and every host another one", async () => {
  answer(street("Weserstraße", 52.485, 13.435, 100));
  const [first] = await streets();
  expect((await streets("weserstr"))[0].area).toEqual(first.area);
  expect((await streets("Weserstr", "other"))[0].area).not.toEqual(first.area);
  vi.stubEnv("BETTER_AUTH_SECRET", "another secret");
  expect((await streets())[0].area).not.toEqual(first.area);
});

it("asks which part of a long street, or one of unknown length", async () => {
  answer(street("Sonnenallee", 52.48, 13.44, 2_000), street("Gasse", 52.5, 13.4, null), street("Weg", 52.52, 13.4, 200));
  expect((await streets()).map(({ name, area }) => [name, Boolean(area)])).toEqual([["Sonnenallee", false], ["Gasse", false], ["Weg", true]]);
});

it("joins the parts of one street but keeps streets of the same name apart", async () => {
  answer(street("Hauptstraße", 52.484, 13.35, 100, { suburb: "Schöneberg", postcode: "10827" }),
    street("Hauptstraße", 52.489, 13.352, 100, { suburb: "Schöneberg", postcode: "10827" }),
    street("Hauptstraße", 52.57, 13.40, 100, { suburb: "Pankow", postcode: "13158" }));
  const found = await streets("Hauptstr");
  expect(found.map(({ detail, neighbourhoods, area }) => [detail, neighbourhoods, Boolean(area)])).toEqual([
    ["Schöneberg, Berlin", ["Schöneberg"], false], ["Pankow, 13158, Berlin", ["Pankow"], true],
  ]);
});

it("offers streets of the city itself before those of its neighbours, and none abroad", async () => {
  answer(street("Ring", 52.40, 13.06, 50, { city: "Potsdam" }), street("Ring", 52.5, 13.4, 50), street("Ring", 52.5, 13.41, 50, { country_code: "pl" }));
  expect((await streets()).map(({ detail }) => detail)).toEqual(["Berlin"]);
});

it("finds a number on the picked street only", async () => {
  const long = { name: "Sonnenallee", lat: 52.48, lng: 13.44 };
  answer(street("Sonnenstraße", 52.6, 13.5, null, { housenumber: "40" }), street("Sonnenallee", 52.4837, 13.4335, null, { housenumber: "40a" }));
  const lookup = await lookupStreetNumber(long, "40", berlin, "host");
  expect(lookup.ok && lookup.area && sphericalDistanceM(lookup.area, { lat: 52.4837, lng: 13.4335 })).toBeLessThan(490);
  // Without that number the search answers with the street as a whole.
  answer(street("Sonnenallee", 52.48, 13.44, 2_000));
  expect(await lookupStreetNumber(long, "999", berlin, "host")).toEqual({ ok: true, area: null });
});

it("reads a number typed after the street, but not one in its name", () => {
  expect(typedNumber("Weserstr. 17a", "Weserstraße")).toBe("17a");
  expect(typedNumber("123 Main St", "Main Street")).toBe("123");
  expect(typedNumber("Straße des 17. Juni", "Straße des 17. Juni")).toBe("");
  expect(typedNumber("Weserstr", "Weserstraße")).toBe("");
});

it("never caches or logs what was typed, also when the search fails", async () => {
  const post = (body: object) => POST(new Request("https://staging.simbacasa.com/api/streets", { method: "POST", body: JSON.stringify(body) }));
  const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
  answer(street("Weserstraße", 52.485, 13.435, 100));
  const found = await post({ in: berlin, query: "Weserstr" });
  expect(found.headers.get("Cache-Control")).toContain("no-store");
  expect(await found.json()).toMatchObject({ streets: [{ name: "Weserstraße" }] });
  vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 429 })));
  expect((await post({ in: berlin, query: "Weserstr" })).status).toBe(503);
  expect((await post({ in: berlin, query: "W" })).status).toBe(400);
  expect(JSON.stringify(warning.mock.calls)).not.toContain("Weser");
});
