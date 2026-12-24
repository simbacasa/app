import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/places/route";
import { BERLIN_ID, berlin, geoapify } from "./geoapify-answers";

const request = (query: string) => new Request(`https://staging.simbacasa.com/api/places?${query}`);

beforeEach(() => vi.stubEnv("GEOAPIFY_API_KEY", "test-key"));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it.each([["city", ""], ["locality", "&scope=destinations"]])("caches results and asks both %s searches", async (type, scope) => {
  const fetchPlaces = vi.fn(async (url: URL, options: RequestInit) => {
    expect(options).toMatchObject({ cache: "no-store", signal: expect.any(AbortSignal) });
    return geoapify({ typeAhead: [berlin], fullName: [berlin] })(url);
  });
  vi.stubGlobal("fetch", fetchPlaces);

  const response = await GET(request(`q=Berlin${scope}`));

  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toContain("s-maxage=86400");
  const body = await response.text();
  expect(body).not.toContain("test-key");
  expect(JSON.parse(body)).toEqual({ places: [{
    name: "Berlin", label: "Berlin, Germany", country: "DE", lat: berlin.lat, lng: berlin.lon, providerId: BERLIN_ID,
    bbox: { south: 52.3382448, west: 13.088345, north: 52.6755087, east: 13.7611609 },
  }] });
  expect(fetchPlaces.mock.calls.map(([url]) => url.origin + url.pathname)).toEqual([
    "https://api.geoapify.com/v1/geocode/autocomplete", "https://api.geoapify.com/v1/geocode/search",
  ]);
  for (const [url] of fetchPlaces.mock.calls) {
    expect(Object.fromEntries(url.searchParams)).toEqual({ text: "Berlin", type, limit: "20", format: "json", lang: "en", apiKey: "test-key" });
  }
});

it("does not cache a genuinely empty result and can recover on the same query", async () => {
  vi.stubGlobal("fetch", geoapify({}));
  const empty = await GET(request("q=Berlin"));
  expect(empty.status).toBe(200);
  expect(empty.headers.get("Cache-Control")).toBe("no-store");
  expect(await empty.json()).toEqual({ places: [] });

  vi.stubGlobal("fetch", geoapify({ typeAhead: [berlin] }));
  const recovered = await GET(request("q=Berlin"));
  expect(await recovered.json()).toMatchObject({ places: [{ name: "Berlin" }] });
});

it.each([
  ["provider throttling", () => Promise.resolve(new Response(null, { status: 429 })), { reason: "http", status: 429 }],
  ["invalid JSON", () => Promise.resolve(new Response("not JSON")), { reason: "invalid_response" }],
  ["invalid envelope", () => Promise.resolve(Response.json({ results: [null] })), { reason: "invalid_response" }],
  ["a refused key", () => Promise.resolve(new Response(null, { status: 401 })), { reason: "http", status: 401 }],
  ["network failure", () => Promise.reject(new TypeError("fetch failed")), { reason: "network" }],
] as const)("returns a non-cacheable 503 for %s", async (_, fetchPlaces, failure) => {
  vi.stubGlobal("fetch", vi.fn(fetchPlaces));
  const warning = vi.spyOn(console, "warn").mockImplementation(() => {});

  const response = await GET(request("q=Hamburg"));

  expect(response.status).toBe(503);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.json()).toMatchObject({ places: [], error: expect.any(String) });
  expect(warning).toHaveBeenCalledWith("City search failed", { scope: "city", ok: false, ...failure });
});

it("classifies an upstream timeout separately without caching the result", async () => {
  const signal = AbortSignal.abort(new DOMException("Timed out", "TimeoutError"));
  vi.spyOn(AbortSignal, "timeout").mockReturnValue(signal);
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(signal.reason));
  const warning = vi.spyOn(console, "warn").mockImplementation(() => {});

  const response = await GET(request("q=Berlin"));

  expect(response.status).toBe(503);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(warning).toHaveBeenCalledWith("City search failed", { scope: "city", ok: false, reason: "timeout" });
});

it("uses the featured city only as a non-cacheable Explore fallback", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 503 })));
  vi.spyOn(console, "warn").mockImplementation(() => {});

  const fallback = await GET(request("q=Berlin&scope=destinations"));
  expect(fallback.status).toBe(200);
  expect(fallback.headers.get("Cache-Control")).toBe("no-store");
  expect(await fallback.json()).toMatchObject({ places: [{ name: "Berlin", label: "Berlin, Germany", country: "DE" }] });

  vi.stubGlobal("fetch", geoapify({ typeAhead: [berlin] }));
  const recovered = await GET(request("q=Berlin&scope=destinations"));
  expect(recovered.headers.get("Cache-Control")).toContain("s-maxage=86400");
  expect(await recovered.json()).toMatchObject({ places: [{ providerId: BERLIN_ID, lng: berlin.lon }] });
});

it.each(["Wedding%2C%20Berlin", "Berlin%20Germany", "Ber"])(
  "does not substitute a featured city for the Explore query %s", async query => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 503 })));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const response = await GET(request(`q=${query}&scope=destinations`));
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  },
);

it("forwards client cancellation and does not report it as a provider failure", async () => {
  const controller = new AbortController();
  const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn(async (_url, { signal }: { signal: AbortSignal }) => {
    controller.abort();
    expect(signal.aborted).toBe(true);
    throw signal.reason;
  }));
  const response = await GET(new Request("https://staging.simbacasa.com/api/places?q=Berlin", { signal: controller.signal }));
  expect(response.status).toBe(499);
  expect(warning).not.toHaveBeenCalled();
});

it("offers a region first by its full name, without the entries it already covers", async () => {
  const crete = (country_code: string, name: string, state: string) => ({ ...berlin, name, state, country_code, other_names: {} });
  vi.stubGlobal("fetch", geoapify({ fullName: [crete("us", "Crete", "Illinois"), crete("gr", "Region of Crete", "Crete")] }));
  const labels = async (query: string) => ((await (await GET(request(query))).json()) as { places: { label: string }[] }).places.map(place => place.label);

  expect(await labels("q=Crete&scope=destinations")).toEqual(["Crete, Greece", "Crete, United States"]);
  // Posts need a town, so the posting forms never get regions.
  expect(await labels("q=Crete")).not.toContain("Crete, Greece");
});

it("keeps offering regions while the city search is down", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 503 })));
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const response = await GET(request("q=Bali&scope=destinations"));
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.json()).toMatchObject({ places: [{ name: "Bali", country: "ID", region: true }] });
});
