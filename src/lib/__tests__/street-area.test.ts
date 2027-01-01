import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/streets/route";
import { sphericalDistanceM } from "../search-distance";
import { lookupStreetNumber, lookupStreets, streetArea } from "../street-area";
import { typedNumber } from "../street-suggestions";

vi.mock("@/lib/session", () => ({ requireUser: async () => ({ id: "host" }), authErrorResponse: () => null }));

const berlin = { city: "Berlin", country: "DE", lat: 52.5174, lng: 13.3951 };
/** Part of a street, as Geoapify describes it. */
const street = (name: string, lat: number, lon: number, more: object = {}) =>
  ({ street: name, city: "Berlin", country_code: "de", lat, lon, result_type: "street", ...more });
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

it("always has the point we know well inside the circle, and never in its middle", () => {
  for (const lat of [0, 52.5, -33.9, 64.1]) for (let host = 0; host < 300; host++) {
    const point = { lat, lng: 13.4 };
    const centre = streetArea(point, `host-${host}`, { ...berlin, street: "Teststraße" });
    const shift = sphericalDistanceM(point, centre);
    expect(shift).toBeGreaterThan(100);
    expect(shift).toBeLessThan(410);
  }
});

it("gives a host the same circle for the same street every time, and every host another one", async () => {
  answer(street("Weserstraße", 52.485, 13.435, { housenumber: "40", result_type: "building" }));
  const picked = { name: "Weserstraße", lat: 52.485, lng: 13.435, places: [] };
  const circle = async (host = "host") => {
    const lookup = await lookupStreetNumber(picked, "40", berlin, host);
    return lookup.ok ? lookup.area : null;
  };
  const first = await circle();
  expect(first).not.toBeNull();
  expect(await circle()).toEqual(first);
  expect(await circle("other")).not.toEqual(first);
  vi.stubEnv("BETTER_AUTH_SECRET", "another secret");
  expect(await circle()).not.toEqual(first);
});

it("joins the parts of one street but keeps streets of the same name apart", async () => {
  // As answered on 28 December 2026: the street in Neukölln in two parts 2 km apart, another one across the river.
  answer(street("Weserstraße", 52.489, 13.425, { suburb: "Neukölln", postcode: "12047" }),
    street("Weserstraße", 52.511, 13.463, { suburb: "Friedrichshain", postcode: "10247" }),
    street("Weserstraße", 52.481, 13.446, { suburb: "Neukölln", postcode: "12059" }));
  expect((await streets("Weserstr")).map(({ detail, neighbourhoods }) => [detail, neighbourhoods])).toEqual([
    ["Neukölln, Berlin", ["Neukölln"]], ["Friedrichshain, 10247, Berlin", ["Friedrichshain"]],
  ]);
});

it("needs no number, and takes the part of a long street nearest the neighbourhood", async () => {
  const [north, south] = [{ lat: 52.489, lng: 13.425 }, { lat: 52.455, lng: 13.475 }];
  answer(street("Sonnenallee", north.lat, north.lng, { suburb: "Neukölln" }), street("Sonnenallee", south.lat, south.lng, { suburb: "Neukölln" }));
  const areaNear = async (neighbourhood?: string) => {
    const lookup = await lookupStreets("Sonnenallee", { ...berlin, neighbourhood }, "host");
    return lookup.ok ? lookup.streets[0].area : null;
  };
  const shift = sphericalDistanceM(north, (await areaNear())!);
  expect(shift).toBeGreaterThan(100);
  expect(shift).toBeLessThan(410);
  expect(await areaNear("Kreuzberg")).toEqual(await areaNear());
  const reversed = [street("Sonnenallee", south.lat, south.lng, { suburb: "Neukölln" }), street("Sonnenallee", north.lat, north.lng, { suburb: "Neukölln" })];
  answer(...reversed);
  expect(sphericalDistanceM(north, (await areaNear("Kreuzberg"))!)).toBeLessThan(410);
});

it("offers streets of the city itself before those of its neighbours, and none abroad", async () => {
  answer(street("Ring", 52.40, 13.06, { city: "Potsdam" }), street("Ring", 52.5, 13.4), street("Ring", 52.5, 13.41, { country_code: "pl" }));
  expect((await streets()).map(({ detail }) => detail)).toEqual(["Berlin"]);
});

it("finds a number on the picked street only", async () => {
  const picked = { name: "Weserstraße", lat: 52.489, lng: 13.425, places: ["Neukölln"] };
  const near = async (number: string) => {
    const lookup = await lookupStreetNumber(picked, number, berlin, "host");
    return lookup.ok && lookup.area ? sphericalDistanceM(lookup.area, { lat: 52.481, lng: 13.446 }) : null;
  };
  answer(street("Weserstraße", 52.511, 13.463, { housenumber: "150", result_type: "building", suburb: "Friedrichshain" }),
    street("Weserweg", 52.489, 13.425, { housenumber: "150", result_type: "building", suburb: "Neukölln" }),
    street("Weserstraße", 52.481, 13.446, { housenumber: "150a", result_type: "building", suburb: "Neukölln" }));
  expect(await near("150")).toBeLessThan(410);
  // Without that number the search answers with the street as a whole, or the other street.
  answer(street("Weserstraße", 52.489, 13.425), street("Weserstraße", 52.511, 13.463, { housenumber: "999", result_type: "building", suburb: "Friedrichshain" }));
  expect(await near("999")).toBeNull();
  // It may repeat the number it didn't find.
  for (const unsure of [{ result_type: "street" }, { result_type: "building", rank: { confidence_building_level: 0 } }, { result_type: "building", rank: { match_type: "match_by_street" } }]) {
    answer(street("Weserstraße", 52.481, 13.446, { housenumber: "999", suburb: "Neukölln", ...unsure }));
    expect(await near("999")).toBeNull();
  }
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
  answer(street("Weserstraße", 52.485, 13.435));
  const found = await post({ in: berlin, query: "Weserstr" });
  expect(found.headers.get("Cache-Control")).toContain("no-store");
  expect(await found.json()).toMatchObject({ streets: [{ name: "Weserstraße" }] });
  vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 429 })));
  expect((await post({ in: berlin, query: "Weserstr" })).status).toBe(503);
  expect((await post({ in: berlin, query: "W" })).status).toBe(400);
  expect(JSON.stringify(warning.mock.calls)).not.toContain("Weser");
});

it("knows every neighbourhood a street runs through, and puts the circle in the host's own", async () => {
  const [kreuzberg, neukoelln] = [{ lat: 52.497, lng: 13.42 }, { lat: 52.488, lng: 13.425 }];
  answer(street("Kottbusser Damm", kreuzberg.lat, kreuzberg.lng, { suburb: "Kreuzberg" }), street("Kottbusser Damm", neukoelln.lat, neukoelln.lng, { suburb: "Neukölln" }));
  for (const [neighbourhood, part] of [["Kreuzberg", kreuzberg], ["Neukölln", neukoelln]] as const) {
    const lookup = await lookupStreets("Kottbusser Damm", { ...berlin, neighbourhood }, "host");
    expect(lookup).toMatchObject({ ok: true, streets: [{ ...part, neighbourhoods: expect.arrayContaining(["Kreuzberg", "Neukölln"]) }] });
  }
});

it("knows the neighbourhood from the house number on a street through several", async () => {
  const picked = { name: "Kottbusser Damm", lat: 52.495, lng: 13.422, places: ["Kreuzberg", "Neukölln"] };
  answer(street("Kottbusser Damm", 52.489, 13.424, { housenumber: "90", result_type: "building", suburb: "Neukölln" }));
  expect(await lookupStreetNumber(picked, "90", berlin, "host")).toMatchObject({ ok: true, neighbourhoods: ["Neukölln"] });
  answer();
  expect(await lookupStreetNumber(picked, "9999", berlin, "host")).toMatchObject({ area: null, neighbourhoods: [] });
});
