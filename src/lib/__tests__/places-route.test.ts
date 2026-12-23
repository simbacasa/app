import { afterEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/places/route";

const request = (query: string) => new Request(`https://staging.simbacasa.com/api/places?${query}`);
const feature = (name: string, coordinates: [number, number], id: number) => ({
  geometry: { coordinates },
  properties: { name, country: "Germany", countrycode: "DE", osm_type: "R", osm_id: id, osm_key: "place" },
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each([
  ["Berlin", false, feature("Berlin", [13.405, 52.52], 62422)],
  ["Hamburg", true, feature("Hamburg", [9.99, 53.55], 62782)],
] as const)("caches actual %s results and preserves the Photon parameters", async (city, destinations, entry) => {
  const fetchPhoton = vi.fn().mockResolvedValue(Response.json({ features: [entry] }));
  vi.stubGlobal("fetch", fetchPhoton);

  const response = await GET(request(`q=${city}${destinations ? "&scope=destinations" : ""}`));

  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toContain("s-maxage=86400");
  expect(await response.json()).toMatchObject({ places: [{
    name: city, country: "DE", lat: entry.geometry.coordinates[1], lng: entry.geometry.coordinates[0],
    providerId: `osm:R:${entry.properties.osm_id}`,
  }] });
  const [url, options] = fetchPhoton.mock.calls[0];
  expect(url.origin).toBe("https://photon.komoot.io");
  expect(url.searchParams.get("q")).toBe(city);
  expect(url.searchParams.get("lang")).toBe("en");
  expect(url.searchParams.get("limit")).toBe(destinations ? "18" : "6");
  expect(url.searchParams.get("layer")).toBe(destinations ? null : "city");
  expect(url.searchParams.getAll("osm_tag")).toEqual(destinations ? ["place", "boundary:administrative"] : []);
  expect(options).toMatchObject({ cache: "no-store", signal: expect.any(AbortSignal) });
});

it("does not cache a genuinely empty result and can recover on the same query", async () => {
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(Response.json({ features: [] }))
    .mockResolvedValueOnce(Response.json({ features: [feature("Berlin", [13.405, 52.52], 62422)] })));

  const empty = await GET(request("q=Berlin"));
  expect(empty.status).toBe(200);
  expect(empty.headers.get("Cache-Control")).toBe("no-store");
  expect(await empty.json()).toEqual({ places: [] });

  const recovered = await GET(request("q=Berlin"));
  expect(await recovered.json()).toMatchObject({ places: [{ name: "Berlin" }] });
});

it.each([
  ["provider throttling", () => Promise.resolve(new Response(null, { status: 429 })), { reason: "http", status: 429 }],
  ["invalid JSON", () => Promise.resolve(new Response("not JSON")), { reason: "invalid_response" }],
  ["invalid envelope", () => Promise.resolve(Response.json({ features: [null] })), { reason: "invalid_response" }],
  ["network failure", () => Promise.reject(new TypeError("fetch failed")), { reason: "network" }],
] as const)("returns a non-cacheable 503 for %s", async (_, fetchPhoton, failure) => {
  vi.stubGlobal("fetch", vi.fn(fetchPhoton));
  const warning = vi.spyOn(console, "warn").mockImplementation(() => {});

  const response = await GET(request("q=Hamburg"));

  expect(response.status).toBe(503);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.json()).toMatchObject({ places: [], error: expect.any(String) });
  expect(warning).toHaveBeenCalledWith("Photon autocomplete request failed", { scope: "city", ok: false, ...failure });
});

it("classifies an upstream timeout separately without caching the result", async () => {
  const signal = AbortSignal.abort(new DOMException("Timed out", "TimeoutError"));
  vi.spyOn(AbortSignal, "timeout").mockReturnValue(signal);
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(signal.reason));
  const warning = vi.spyOn(console, "warn").mockImplementation(() => {});

  const response = await GET(request("q=Berlin"));

  expect(response.status).toBe(503);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(warning).toHaveBeenCalledWith("Photon autocomplete request failed", { scope: "city", ok: false, reason: "timeout" });
});

it("uses the featured city only as a non-cacheable Explore fallback", async () => {
  const photon = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ features: [feature("Berlin", [13.395, 52.517], 62422)] }));
  vi.stubGlobal("fetch", photon);
  vi.spyOn(console, "warn").mockImplementation(() => {});

  const fallback = await GET(request("q=Berlin&scope=destinations"));
  expect(fallback.status).toBe(200);
  expect(fallback.headers.get("Cache-Control")).toBe("no-store");
  expect(await fallback.json()).toMatchObject({ places: [{ name: "Berlin", label: "Berlin, Germany", country: "DE" }] });

  const recovered = await GET(request("q=Berlin&scope=destinations"));
  expect(recovered.headers.get("Cache-Control")).toContain("s-maxage=86400");
  expect(await recovered.json()).toMatchObject({ places: [{ providerId: "osm:R:62422", lng: 13.395 }] });
});

it.each(["Wedding%2C%20Berlin", "Berlin%20Germany", "Bali", "Ber"])(
  "does not substitute a featured city for the Explore query %s", async query => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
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
