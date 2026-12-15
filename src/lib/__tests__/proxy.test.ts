import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";

const at = (host: string, path: string) =>
  proxy(new NextRequest(`https://${host}${path}`, { headers: { host } }));

beforeEach(() => {
  vi.stubEnv("BETTER_AUTH_URL", "https://simbacasa.com");
  vi.stubEnv("HQ_ORIGIN", "https://hq.simbacasa.com");
  vi.stubEnv("HQ_ACCESS_MODE", "oidc");
  vi.stubEnv("HQ_SYNTHETIC_TEST", "false");
});
afterEach(() => vi.unstubAllEnvs());

describe("administration lives only on HQ", () => {
  it("has no admin pages or endpoints on the member site", () => {
    for (const path of ["/admin", "/admin/login", "/admin/operations", "/api/admin", "/api/admin/id-photos/u1/doc",
      "/api/membership/withdrawal-review"]) {
      expect(at("simbacasa.com", path).status).toBe(404);
    }
  });

  it("leaves ordinary member pages alone", () => {
    for (const path of ["/", "/explore", "/administration-guide", "/api/listings"]) {
      expect(at("simbacasa.com", path).status).not.toBe(404);
    }
  });

  it("serves the admin area on the HQ host", () => {
    expect(at("hq.simbacasa.com", "/admin").status).not.toBe(404);
    expect(at("hq.simbacasa.com", "/explore").status).toBe(404);
  });
});
