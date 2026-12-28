import { beforeEach, describe, expect, it, vi } from "vitest";
import { publishingEntry } from "../publishing-entry";

const { currentUser, countOffers, countSearches } = vi.hoisted(() => ({
  currentUser: vi.fn(),
  countOffers: vi.fn(),
  countSearches: vi.fn(),
}));

vi.mock("@/db", () => ({ getDb: () => ({}) }));
vi.mock("@/lib/publishing-rights", async importOriginal => ({
  ...await importOriginal<typeof import("../publishing-rights")>(), hasActiveMembership: async () => false,
}));
vi.mock("@/lib/listing-draft", () => ({ isAiConfigured: () => false }));
vi.mock("@/lib/swap", () => ({ ownPublishedPlaces: async () => [] }));
vi.mock("@/lib/post-limits", () => ({ countActiveOffers: countOffers, countActiveSearches: countSearches }));
vi.mock("@/lib/session", () => ({
  currentUser,
  isMember: (user: { memberStatus: string }) => user.memberStatus === "member",
  needsIdCheckToPublish: (user: { idCheckStatus: string }) => user.idCheckStatus !== "verified",
}));

const eligible = {
  id: "fixture-publisher",
  memberStatus: "member",
  isBanned: false,
  onboardingCompletedAt: new Date(0),
  onboardingProfileAt: null,
  houseRulesAcceptedAt: null,
  telegramHandle: "fixture_publisher",
  idCheckStatus: "verified",
};

beforeEach(() => {
  currentUser.mockResolvedValue(eligible);
  countOffers.mockResolvedValue(0);
  countSearches.mockResolvedValue(0);
});

describe.each([["offer", "/new"], ["search", "/requests/new"]] as const)("%s publishing", (kind, path) => {
  it.each([
    [null, "Sign in to publish", "/sign-in"],
    [{ onboardingCompletedAt: null }, "Finish setting up your account", "/join"],
    [{ idCheckStatus: "none" }, "Verify your identity", "/verify"],
  ] as const)("returns an actionable requirement and preserves the publish destination", async (changes, title, actionPath) => {
    currentUser.mockResolvedValue(changes ? { ...eligible, ...changes } : null);
    const entry = await publishingEntry(kind, { city: "Berlin" }, true);
    expect(entry).toMatchObject({ requirement: { title } });
    if (!("requirement" in entry)) throw new Error("Missing publishing requirement");
    const action = new URL(entry.requirement.action!.href, "https://simbacasa.invalid");
    expect(action.pathname).toBe(actionPath);
    expect(action.searchParams.get("next")).toBe(`${path}?city=Berlin`);
  });

  it("allows an approved but unverified member to prepare a draft", async () => {
    currentUser.mockResolvedValue({ ...eligible, idCheckStatus: "none" });
    expect(await publishingEntry(kind, {})).toMatchObject({ ready: { ownerId: eligible.id } });
  });

  it.each([[1, false], [2, true]])("with %s posts online, opens the form and says whether the limit is reached", async (online, limitReached) => {
    (kind === "offer" ? countOffers : countSearches).mockResolvedValue(online);
    expect(await publishingEntry(kind, {})).toMatchObject({ ready: { limitReached } });
  });

  it.each(["fixture_publisher", null])("opens the form for an approved member with handle %s", async (telegramHandle) => {
    currentUser.mockResolvedValue({ ...eligible, telegramHandle });
    expect(await publishingEntry(kind, { city: "Berlin" })).toMatchObject({
      ready: { ownerId: "fixture-publisher", path: `${path}?city=Berlin`, hasDirectContact: Boolean(telegramHandle) },
    });
  });
});
