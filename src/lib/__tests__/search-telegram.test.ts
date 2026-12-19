import { afterEach, describe, expect, it, vi } from "vitest";
import { syncSearchPost } from "../bot";
import { getActiveMemberSearch, type HousingRequest } from "../requests";
import { removeTelegramPost, syncTelegramPost } from "../telegram-posts";
import { publicationSummaryText } from "../telegram-publication-summary";
import { hasHomeOfferConfirmations } from "../home-offer-confirmations";

vi.mock("../requests", async (importOriginal) => ({
  ...await importOriginal<typeof import("../requests")>(),
  getActiveMemberSearch: vi.fn(),
}));
vi.mock("../telegram-posts", async (importOriginal) => ({
  ...await importOriginal<typeof import("../telegram-posts")>(),
  syncTelegramPost: vi.fn(),
  removeTelegramPost: vi.fn(),
}));

afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });

describe("launch publishing", () => {
  it("never sends an individual search announcement and removes inactive legacy copies", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-token");
    vi.mocked(getActiveMemberSearch).mockResolvedValueOnce({ id: 12 } as HousingRequest).mockResolvedValueOnce(null);
    await syncSearchPost(12);
    expect(removeTelegramPost).not.toHaveBeenCalled();
    await syncSearchPost(12);
    expect(removeTelegramPost).toHaveBeenCalledWith("search:12");
    expect(removeTelegramPost).toHaveBeenCalledWith("search:12:swap");
    expect(syncTelegramPost).not.toHaveBeenCalled();
  });

  it("combines counts across categories, escapes city names and skips empty summaries", () => {
    expect(publicationSummaryText([], [])).toBeNull();
    expect(publicationSummaryText(
      [{ city: "Berlin & surroundings", country: "DE", count: 2 }],
      [{ city: "BERLIN & SURROUNDINGS", country: "DE", count: 1 }],
    )).toContain("🇩🇪 Berlin &amp; surroundings — 2 new homes · 1 new search");
  });

  it("requires both explicit home offer confirmations", () => {
    expect(hasHomeOfferConfirmations({ personalHome: true, authorisedToRent: true })).toBe(true);
    expect(hasHomeOfferConfirmations({ personalHome: true })).toBe(false);
    expect(hasHomeOfferConfirmations({ personalHome: "true", authorisedToRent: true })).toBe(false);
    expect(hasHomeOfferConfirmations({ personalHome: true, authorisedToRent: false })).toBe(false);
  });
});
