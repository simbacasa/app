import { afterEach, describe, expect, it, vi } from "vitest";
import { toDayNumber } from "../dates";
import { hasHomeOfferConfirmations } from "../home-offer-confirmations";
import { syncSearchPost } from "../bot";
import { getActiveMemberSearch, type HousingRequest } from "../requests";
import { isOwnPublishedListing } from "../swap";
import { syncTelegramPost } from "../telegram-posts";

vi.mock("../requests", async (importOriginal) => ({
  ...await importOriginal<typeof import("../requests")>(),
  getActiveMemberSearch: vi.fn(),
}));
vi.mock("../swap", async (importOriginal) => ({
  ...await importOriginal<typeof import("../swap")>(),
  isOwnPublishedListing: vi.fn(),
}));
vi.mock("../telegram-posts", async (importOriginal) => ({
  ...await importOriginal<typeof import("../telegram-posts")>(),
  syncTelegramPost: vi.fn(),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("Telegram home searches", () => {
  const request = {
    seekerId: "test-seeker",
    city: "Berlin & surroundings",
    guests: 1,
    roomType: "either",
    checkIn: toDayNumber("2027-01-05"),
    checkOut: toDayNumber("2027-01-25"),
    note: "Keep this note on the member site.",
    swapListingId: 7,
    budgetPeriod: null,
    maxBudgetCents: null,
  } satisfies Partial<HousingRequest>;

  it("posts in the same topic as homes and shares the swap dates without the member's note", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-token");
    vi.stubEnv("TELEGRAM_GROUP_ID", "-10099");
    vi.stubEnv("TELEGRAM_LISTINGS_TOPIC_ID", "42");
    vi.stubEnv("BETTER_AUTH_URL", "https://example.test");
    vi.mocked(getActiveMemberSearch).mockResolvedValue(request as HousingRequest);
    vi.mocked(isOwnPublishedListing).mockResolvedValue(true);

    await syncSearchPost(12);

    const [[key, content, target, button]] = vi.mocked(syncTelegramPost).mock.calls;
    expect(key).toBe("search:12");
    expect(target).toEqual({ chatId: "-10099", topicId: 42 });
    if (typeof content !== "function") throw new Error("Expected content to load under the post lock.");
    const tx = {} as Parameters<typeof content>[0];
    const text = await content(tx);
    expect(text).toContain("Berlin &amp; surroundings");
    expect(text).toContain("5 Jan to 25 Jan 2027");
    expect(text).toContain("Swap possible");
    expect(text).not.toContain("https://example.test/requests/12");
    expect(button).toEqual({ text: "View search", url: "https://example.test/requests/12" });
    expect(text).not.toContain(request.note);
    expect(isOwnPublishedListing).toHaveBeenCalledWith(7, "test-seeker", tx);

    vi.mocked(getActiveMemberSearch).mockResolvedValue({ ...request, title: "Quiet <nest>" } as unknown as HousingRequest);
    expect(await content(tx)).toContain("🔎 <b>Quiet &lt;nest&gt;</b>\nRoom or home in Berlin &amp; surroundings · 1 person");

    vi.mocked(getActiveMemberSearch).mockResolvedValue(null);
    await expect(content(tx)).resolves.toBeNull();
  });

  it.each([
    ["either", "Room or entire home"],
    ["shared", "Room in a shared home"],
    ["whole_flat", "Entire home"],
  ] as const)("describes the %s housing preference clearly", async (roomType, label) => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-token");
    vi.stubEnv("TELEGRAM_GROUP_ID", "-10099");
    vi.mocked(getActiveMemberSearch).mockResolvedValue({ ...request, roomType, swapListingId: null } as HousingRequest);

    await syncSearchPost(12);

    const [[, content]] = vi.mocked(syncTelegramPost).mock.calls;
    if (typeof content !== "function") throw new Error("Expected content to load under the post lock.");
    const text = await content({} as Parameters<typeof content>[0]);
    expect(text?.split("\n")[1]).toBe(`${label} · 1 person`);
  });

  it.each([
    ["open-ended", { checkOut: null }, 3],
    ["a flexible week in a long window", { checkOut: toDayNumber("2027-12-31"), flexibleDuration: { unit: "week", desired: 1, minimum: null, maximum: null } }, 1],
  ] as const)("picks the Berlin topic by length of stay: %s", async (_, dates, topicId) => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-token");
    vi.stubEnv("TELEGRAM_GROUP_ID", "-10099");
    vi.stubEnv("TELEGRAM_TOPICS", '{"berlin-short":1,"berlin-mid":2,"berlin-long":3}');
    vi.mocked(getActiveMemberSearch).mockResolvedValue({ ...request, city: "Berlin", country: "DE", ...dates } as unknown as HousingRequest);
    await syncSearchPost(12);
    expect(vi.mocked(syncTelegramPost).mock.calls[0][2]).toEqual({ chatId: "-10099", topicId });
  });

  it("is not posted when the bot or group isn't set up", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-token");
    vi.stubEnv("TELEGRAM_GROUP_ID", "");
    await syncSearchPost(12);
    expect(syncTelegramPost).toHaveBeenCalledWith("search:12", expect.any(Function), null, expect.objectContaining({ text: "View search" }));
  });

  it("requires both explicit home offer confirmations", () => {
    expect(hasHomeOfferConfirmations({ personalHome: true, authorisedToRent: true })).toBe(true);
    expect(hasHomeOfferConfirmations({ personalHome: true })).toBe(false);
    expect(hasHomeOfferConfirmations({ personalHome: "true", authorisedToRent: true })).toBe(false);
    expect(hasHomeOfferConfirmations({ personalHome: true, authorisedToRent: false })).toBe(false);
  });
});
