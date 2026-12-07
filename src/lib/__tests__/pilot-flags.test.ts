import { describe, it, expect, vi, afterEach } from "vitest";
import { idUploadsPaused, idCheckRequiredToPublish, reviewsEnabled, introductionsEnabled } from "../pilot-flags";

afterEach(() => vi.unstubAllEnvs());

describe("pilot settings", () => {
  it("defaults: ID uploads paused, ID still required to publish, reviews and introductions off", () => {
    for (const k of ["ID_UPLOADS_PAUSED", "ID_CHECK_REQUIRED_TO_PUBLISH", "REVIEWS_ENABLED", "INTRODUCTIONS_ENABLED"]) vi.stubEnv(k, "");
    expect(idUploadsPaused()).toBe(true);
    expect(idCheckRequiredToPublish()).toBe(true);
    expect(reviewsEnabled()).toBe(false);
    expect(introductionsEnabled()).toBe(false);
  });

  it("only an explicit value changes them", () => {
    vi.stubEnv("ID_UPLOADS_PAUSED", "false");
    vi.stubEnv("ID_CHECK_REQUIRED_TO_PUBLISH", "FALSE");
    vi.stubEnv("REVIEWS_ENABLED", "true");
    vi.stubEnv("INTRODUCTIONS_ENABLED", "true");
    expect(idUploadsPaused()).toBe(false);
    expect(idCheckRequiredToPublish()).toBe(false);
    expect(reviewsEnabled()).toBe(true);
    expect(introductionsEnabled()).toBe(true);
    vi.stubEnv("ID_UPLOADS_PAUSED", "no");
    expect(idUploadsPaused()).toBe(true); // anything but "false" keeps uploads paused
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
