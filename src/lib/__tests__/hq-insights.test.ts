import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { gaPropertyId, fetchGa4Reports } from "../hq-ga4";
import { insightsPeriod } from "../hq-insights-period";
import { toDayNumber } from "../dates";

vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));
const today = toDayNumber("2026-12-15");
const range = { startDate: "2026-12-09", endDate: "2026-12-15" };

describe("HQ insights date ranges", () => {
  it("uses equal, non-overlapping inclusive calendar periods", () => {
    expect(insightsPeriod({ period: "7" }, today)).toMatchObject({
      start: "2026-12-09", end: "2026-12-15", next: "2026-12-16", previous: "2026-12-02", previousEnd: "2026-12-08",
    });
  });
  it("supports a single day and rejects invalid or future bounds", () => {
    expect(insightsPeriod({ period: "custom", start: "2026-12-12", end: "2026-12-12" }, today)).toMatchObject({
      period: "custom", previous: "2026-12-11", next: "2026-12-13",
    });
    for (const end of ["2026-11-31", "2026-12-16", "2026-12-07"]) {
      expect(insightsPeriod({ period: "custom", start: "2026-12-08", end }, today)).toMatchObject({ period: "30", invalid: true });
    }
  });
});

describe("GA4 read-only reporting", () => {
  it("extracts a property ID from the account/property reference", () => {
    expect(gaPropertyId("a417346427p565677829")).toBe("565677829");
    expect(gaPropertyId("G-ZF7Z937XZQ")).toBeNull();
  });

  const key = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const config = { property: "565677829", email: "fixture@example.invalid", key };

  it("sends aggregate requests with read-only credentials and filters private report paths", async () => {
    const mock = vi.fn<typeof fetch>().mockImplementation(async (input, init) => {
      if (String(input).includes("oauth2.")) {
        const jwt = (init?.body as URLSearchParams).get("assertion")!;
        const claims = JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString());
        expect(claims.scope).toBe("https://www.googleapis.com/auth/analytics.readonly");
        return Response.json({ access_token: "mock-token" });
      }
      expect(String(input)).toContain("/properties/565677829:batchRunReports");
      const { requests } = JSON.parse(String(init?.body)) as { requests: { dimensions: { name: string }[] }[] };
      return Response.json({ reports: requests.map(req => req.dimensions.some(x => x.name === "pagePath") ? {
        rows: ["/", "/profile/123", "/?token=private"].map(value => ({
          dimensionValues: [{ value }], metricValues: [{ value: "12" }],
        })),
      } : {}) });
    });
    const data = await fetchGa4Reports(config, range, range, mock);
    expect(mock).toHaveBeenCalledTimes(3);
    expect(data.pages).toEqual([{ label: "Home", count: 12 }]);
    expect(data.totals).toEqual([]);
  });

  const provider = "projects/333130360296/locations/global/workloadIdentityPools/vercel/providers/vercel";

  it("exchanges the Vercel OIDC token for a short-lived read-only token without a key", async () => {
    const calls: string[] = [];
    const mock = vi.fn<typeof fetch>().mockImplementation(async (input, init) => {
      const url = String(input);
      calls.push(url.split("?")[0]);
      if (url.startsWith("https://sts.")) {
        const body = JSON.parse(String(init?.body));
        expect(body).toMatchObject({ audience: `//iam.googleapis.com/${provider}`, subjectToken: "vercel-oidc" });
        return Response.json({ access_token: "federated" });
      }
      if (url.startsWith("https://iamcredentials.")) {
        expect(url).toContain("/serviceAccounts/fixture%40example.invalid:generateAccessToken");
        expect(new Headers(init?.headers).get("authorization")).toBe("Bearer federated");
        expect(JSON.parse(String(init?.body)).scope).toEqual(["https://www.googleapis.com/auth/analytics.readonly"]);
        return Response.json({ accessToken: "ga-token" });
      }
      expect(new Headers(init?.headers).get("authorization")).toBe("Bearer ga-token");
      return Response.json({ reports: JSON.parse(String(init?.body)).requests.map(() => ({})) });
    });
    await fetchGa4Reports({ property: "565677829", email: "fixture@example.invalid", provider, oidcToken: async () => "vercel-oidc" }, range, range, mock);
    expect(calls.slice(0, 2)).toEqual(["https://sts.googleapis.com/v1/token",
      "https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/fixture%40example.invalid:generateAccessToken"]);
    expect(mock).toHaveBeenCalledTimes(4);
  });

  it("fails closed without a Vercel OIDC token or when impersonation is refused", async () => {
    const none = vi.fn<typeof fetch>();
    await expect(fetchGa4Reports({ property: "1", email: "a@b.invalid", provider, oidcToken: () => Promise.reject(new Error("no token")) }, range, range, none))
      .rejects.toThrow("Analytics authentication failed");
    expect(none).not.toHaveBeenCalled();
    const refused = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ access_token: "federated" }))
      .mockResolvedValueOnce(Response.json({}, { status: 403 }));
    await expect(fetchGa4Reports({ property: "1", email: "a@b.invalid", provider, oidcToken: async () => "t" }, range, range, refused))
      .rejects.toThrow("Analytics authentication failed");
  });

  it("treats a provider quota response as unavailable rather than an empty success", async () => {
    const mock = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ access_token: "mock-token" }))
      .mockResolvedValue(Response.json({}, { status: 429 }));
    await expect(fetchGa4Reports(config, range, range, mock)).rejects.toThrow("Analytics reports unavailable");
  });
});
