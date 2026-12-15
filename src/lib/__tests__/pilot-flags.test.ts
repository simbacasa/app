import { describe, it, expect, vi, afterEach } from "vitest";
import { idCheckRequiredToPublish, reviewsEnabled } from "../pilot-flags";

afterEach(() => vi.unstubAllEnvs());

describe("pilot settings", () => {
  it("defaults: ID still required to publish, reviews off", () => {
    for (const k of ["ID_CHECK_REQUIRED_TO_PUBLISH", "REVIEWS_ENABLED"]) vi.stubEnv(k, "");
    expect(idCheckRequiredToPublish()).toBe(true);
    expect(reviewsEnabled()).toBe(false);
  });

  it("only an explicit value changes them", () => {
    vi.stubEnv("ID_CHECK_REQUIRED_TO_PUBLISH", "FALSE");
    vi.stubEnv("REVIEWS_ENABLED", "true");
    expect(idCheckRequiredToPublish()).toBe(false);
    expect(reviewsEnabled()).toBe(true);
    vi.stubEnv("ID_CHECK_REQUIRED_TO_PUBLISH", "no");
    expect(idCheckRequiredToPublish()).toBe(true); // anything but "false" keeps the rule
  });
  it("ignores the bypass in production and hosted preview", () => {
    vi.stubEnv("ID_CHECK_REQUIRED_TO_PUBLISH", "false");
    vi.stubEnv("NODE_ENV", "production");
    expect(idCheckRequiredToPublish()).toBe(true);
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(idCheckRequiredToPublish()).toBe(true);
  });

  it("only allows the development bypass with local auth and database", () => {
    vi.stubEnv("ID_CHECK_REQUIRED_TO_PUBLISH", "false");
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("BETTER_AUTH_URL", "http://localhost:4021");
    vi.stubEnv("DATABASE_URL", "postgres://localhost/simbacasa");
    expect(idCheckRequiredToPublish()).toBe(false);
    vi.stubEnv("DATABASE_URL", "postgres://shared.invalid/simbacasa");
    expect(idCheckRequiredToPublish()).toBe(true);
  });

});

describe("reviews hidden during the pilot (P0-F)", () => {
  it("shows no reviews, offers none to write, and refuses new ones, without touching the data", async () => {
    vi.stubEnv("REVIEWS_ENABLED", "");
    vi.stubEnv("DATABASE_URL", "postgres://nobody@127.0.0.1:1/none"); // would fail if queried
    const { reviewsAbout, reviewsToWrite } = await import("../stays");
    expect(await reviewsAbout("u_anna")).toEqual([]);
    expect(await reviewsToWrite("u_anna")).toEqual([]);
    const { POST } = await import("@/app/api/stays/[id]/review/route");
    const r = await POST(new Request("http://x", { method: "POST", body: "{}" }), { params: Promise.resolve({ id: "1" }) });
    expect(r.status).toBe(404);
    const { sendReviewRequests } = await import("../bot");
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "123:fake");
    expect(await sendReviewRequests()).toBe(0);
  });
});
