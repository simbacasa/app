import { afterEach, expect, it, vi } from "vitest";
import { applicationFormOrigin } from "../application-form-origin";

const origin = (headers: Record<string, string>) =>
  applicationFormOrigin(new Request("http://127.0.0.1:4000/api/id-check/didit-sandbox/start", { method: "POST", headers }));

afterEach(() => vi.unstubAllEnvs());

it("accepts a form that someone reached by clicking on from an invite link", () => {
  vi.stubEnv("BETTER_AUTH_URL", "https://simbacasa.com");
  expect(origin({ origin: "https://simbacasa.com" })).toBe("https://simbacasa.com");
  expect(origin({ origin: "null", "sec-fetch-site": "same-origin" })).toBe("https://simbacasa.com");
});

it("still refuses forms sent from anywhere else", () => {
  vi.stubEnv("BETTER_AUTH_URL", "https://simbacasa.com");
  for (const site of ["cross-site", "same-site", "none"]) expect(origin({ origin: "null", "sec-fetch-site": site })).toBeNull();
  expect(origin({ origin: "null" })).toBeNull();
  expect(origin({ origin: "https://example.com", "sec-fetch-site": "same-origin" })).toBeNull();
  expect(origin({})).toBeNull();
});
