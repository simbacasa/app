import { afterEach, describe, expect, it, vi } from "vitest";
import { awaitingMarketplaceAdmission, canSubmitIdentity, needsApplicationInvitation, hasAcceptedOnboarding, marketplaceApplicationStep, onboardingEntryPath, onboardingReady } from "../onboarding-progress";
import { telegramCommunityStatus } from "../telegram-community";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("onboarding progress", () => {
  const at = new Date();
  const fresh = { onboardingProfileAt: null, houseRulesAcceptedAt: null, onboardingCompletedAt: null };
  const member = { memberStatus: "member", idCheckStatus: "verified", isBanned: false } as const;

  it("requires a saved profile and rules before verification can complete onboarding", () => {
    expect(hasAcceptedOnboarding({ ...fresh, onboardingProfileAt: at })).toBe(false);
    const accepted = { ...fresh, onboardingProfileAt: at, houseRulesAcceptedAt: at };
    expect(onboardingReady({ ...accepted, ...member, idCheckStatus: "submitted" })).toBe(false);
    expect(onboardingReady({ ...accepted, ...member, memberStatus: "pending" })).toBe(false);
    expect(onboardingReady({ ...accepted, ...member })).toBe(true);
    expect(onboardingReady({ ...accepted, ...member, isBanned: true })).toBe(false);
  });

  it("keeps applicants outside the private marketplace until admitted", () => {
    const accepted = { ...fresh, onboardingProfileAt: at, houseRulesAcceptedAt: at };
    expect(awaitingMarketplaceAdmission({ ...accepted, ...member, idCheckStatus: "submitted" })).toBe(true);
    expect(awaitingMarketplaceAdmission({ ...accepted, ...member, idCheckStatus: "rejected" })).toBe(true);
    expect(awaitingMarketplaceAdmission({ ...accepted, ...member, memberStatus: "pending" })).toBe(true);
    expect(awaitingMarketplaceAdmission({ ...accepted, ...member, isBanned: true })).toBe(true);
    expect(awaitingMarketplaceAdmission({ ...accepted, ...member })).toBe(false);
  });

  it.each([
    ["not started", {}, "apply", false],
    ["incomplete application", { onboardingProfileAt: at }, "continue", false],
    ["waiting for approval", { joinRequestedAt: at, idCheckStatus: "verified" as const }, "review", false],
    ["approved with identity pending", { memberStatus: "member" as const, idCheckStatus: "submitted" as const }, "activate", false],
    ["approved with email pending", { ...member, onboardingCompletedAt: at, accountEmailRequired: true }, "activate", false],
    ["approved with activation pending", { ...member, onboardingCompletedAt: at, communityActivationRequired: true, communityEntrySource: "telegram" as const }, "activate", false],
    ["fully activated", { ...member, onboardingCompletedAt: at }, "activate", true],
  ] as const)("checks marketplace permission for %s", (_state, progress, step, ready) => {
    const user = {
      ...fresh, ...member, memberStatus: "pending" as const, idCheckStatus: "none" as const,
      joinRequestedAt: null, communityEntrySource: null, ...progress,
    };
    expect(marketplaceApplicationStep(user)).toBe(step);
    expect(onboardingReady(user)).toBe(ready);
  });

  it("keeps an uninvited draft intact while requiring an invitation to progress", () => {
    const draft = { ...fresh, ...member, memberStatus: "pending" as const, invitedById: null,
      joinRequestedAt: null, communityEntrySource: null, onboardingProfileAt: at, houseRulesAcceptedAt: at };
    expect(needsApplicationInvitation(draft)).toBe(true);
    expect(canSubmitIdentity(draft)).toBe(false);
    expect(needsApplicationInvitation({ ...draft, invitedById: "inviter" })).toBe(false);
    expect(canSubmitIdentity({ ...draft, invitedById: "inviter" })).toBe(true);
    expect(needsApplicationInvitation({ ...draft, joinRequestedAt: at })).toBe(false);
    expect(canSubmitIdentity({ ...draft, joinRequestedAt: at })).toBe(true);
  });

  it("lets confirmed group applicants apply while keeping marketplace access restricted", () => {
    const groupOnly = { ...fresh, ...member, memberStatus: "pending" as const, communityEntrySource: "telegram" as const,
      invitedById: null, joinRequestedAt: null, communityActivationRequired: true };
    expect(needsApplicationInvitation(groupOnly)).toBe(false);
    expect(canSubmitIdentity(groupOnly)).toBe(false);
    expect(awaitingMarketplaceAdmission(groupOnly)).toBe(true);
    const saved = { ...groupOnly, onboardingProfileAt: at, houseRulesAcceptedAt: at };
    expect(needsApplicationInvitation(saved)).toBe(false);
    expect(canSubmitIdentity(saved)).toBe(true);
    expect(awaitingMarketplaceAdmission(saved)).toBe(true);
    expect(awaitingMarketplaceAdmission({ ...saved, memberStatus: "rejected" })).toBe(true);
    expect(awaitingMarketplaceAdmission({ ...saved, memberStatus: "member", onboardingCompletedAt: at })).toBe(true);
    expect(awaitingMarketplaceAdmission({ ...saved, memberStatus: "member", communityActivatedAt: at })).toBe(false);
  });

  it("recognises previously completed accounts without fabricating a rules acceptance", () => {
    expect(onboardingReady({ ...fresh, ...member, onboardingCompletedAt: at })).toBe(true);
  });
});

describe("Telegram community membership", () => {
  const user = { id: "new-user", email: "someone@example.invalid", telegramId: 123 };

  it.each([
    [{ status: "member" }, "member"],
    [{ status: "administrator" }, "member"],
    [{ status: "restricted", is_member: true }, "member"],
    [{ status: "restricted", is_member: false }, "outside"],
    [{ status: "left" }, "outside"],
    [{ status: "kicked" }, "outside"],
    [{ status: "unknown" }, "unavailable"],
  ])("interprets the Bot API response %o as %s", async (result, expected) => {
    vi.stubEnv("TELEGRAM_GROUP_ID", "-1001");
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-token");
    const fetch = vi.fn(async (url: string, init: RequestInit) => Response.json({ ok: true,
      result: url.endsWith("/getMe") ? { id: 456 }
        : JSON.parse(String(init.body)).user_id === 456 ? { status: "administrator" } : result,
    }));
    vi.stubGlobal("fetch", fetch);
    await expect(telegramCommunityStatus(user)).resolves.toBe(expected);
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/getChatMember$/),
      expect.objectContaining({ body: JSON.stringify({ chat_id: "-1001", user_id: 123 }) }),
    );
  });

  it("does not grant access if Telegram cannot confirm membership", async () => {
    vi.stubEnv("TELEGRAM_GROUP_ID", "-1001");
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-token");
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    await expect(telegramCommunityStatus(user)).resolves.toBe("unavailable");
  });

  it("does not grant the demo shortcut in public production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("TELEGRAM_GROUP_ID", "");
    await expect(telegramCommunityStatus({
      id: "u_gil", email: "u_gil@users.telegram.invalid", telegramId: null,
    })).resolves.toBe("unavailable");
  });
});

describe("account-state entry routing", () => {
  const submitted = new Date();
  const base = {
    onboardingProfileAt: submitted, houseRulesAcceptedAt: submitted, onboardingCompletedAt: null,
    isBanned: false, memberStatus: "pending", idCheckStatus: "none", accountEmailRequired: true,
    accountEmailVerifiedAt: null, communityActivationRequired: true, communityActivatedAt: null,
    communityEntrySource: "invitation", communityApprovedAt: null, joinRequestedAt: null,
  } as const;

  it.each([
    { onboardingProfileAt: null },
    { joinRequestedAt: submitted, idCheckStatus: "submitted" },
    { joinRequestedAt: submitted, idCheckStatus: "verified", accountEmailVerifiedAt: submitted },
    { memberStatus: "member", joinRequestedAt: submitted, communityApprovedAt: submitted, idCheckStatus: "verified" },
  ] as const)("sends incomplete or pending accounts through the existing application steps (%j)", state => {
    expect(onboardingEntryPath({ ...base, ...state }, "/listing/42")).toBe("/join?next=%2Flisting%2F42");
  });

  it("only sends approved eligible accounts to the celebration and preserves their destination", () => {
    const eligible = { ...base, memberStatus: "member", idCheckStatus: "verified", joinRequestedAt: submitted,
      communityApprovedAt: submitted, accountEmailVerifiedAt: submitted } as const;
    expect(onboardingEntryPath(eligible, "/listing/42", true)).toBe("/join/activate?next=%2Flisting%2F42&lang=de");
    expect(onboardingEntryPath(eligible, "/join/activate")).toBe("/join/activate");
    expect(onboardingEntryPath({ ...eligible, communityActivatedAt: submitted }, "/listing/42")).toBe("/listing/42");
    expect(onboardingEntryPath({ ...eligible, communityActivatedAt: submitted }, "/join/activate")).toBe("/");
  });
});
