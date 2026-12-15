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

  it("treats a provider quota response as unavailable rather than an empty success", async () => {
    const mock = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({ access_token: "mock-token" }))
      .mockResolvedValue(Response.json({}, { status: 429 }));
    await expect(fetchGa4Reports(config, range, range, mock)).rejects.toThrow("Analytics reports unavailable");
  });
});
