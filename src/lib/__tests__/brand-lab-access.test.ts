import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const currentUser = vi.hoisted(() => vi.fn());
const recentHomes = vi.hoisted(() => vi.fn());

vi.mock("@/lib/session", () => ({ currentUser }));
vi.mock("@/lib/showcase", () => ({ recentHomes }));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  notFound: () => { throw new Error("NOT_FOUND"); },
}));

import BrandLabPage from "@/app/brand-lab/page";

const member = {
  isBanned: false, memberStatus: "member", idCheckStatus: "verified",
  onboardingCompletedAt: new Date(), onboardingProfileAt: new Date(), houseRulesAcceptedAt: new Date(),
  accountEmailRequired: false, accountEmailVerifiedAt: null,
  communityActivationRequired: false, communityActivatedAt: null, communityEntrySource: null,
};

// The page renders alongside its layout, so it has to refuse people itself before reading any homes.
describe("Brand Lab access", () => {
  beforeEach(() => { recentHomes.mockReset().mockResolvedValue([]); });
  afterEach(() => { vi.unstubAllEnvs(); });

  it.each([
    ["a visitor", null],
    ["an applicant", { ...member, memberStatus: "pending" }],
    ["an approved member without an ID check", { ...member, idCheckStatus: "none" }],
    ["a member who still has to activate", { ...member, communityActivationRequired: true }],
    ["a banned member", { ...member, isBanned: true }],
  ])("reads no homes for %s", async (_name, viewer) => {
    currentUser.mockResolvedValue(viewer);
    await expect(BrandLabPage()).rejects.toThrow("NOT_FOUND");
    expect(recentHomes).not.toHaveBeenCalled();
  });

  it("stays hidden on production, even for a full member", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    currentUser.mockResolvedValue(member);
    await expect(BrandLabPage()).rejects.toThrow("NOT_FOUND");
    expect(recentHomes).not.toHaveBeenCalled();
  });

  it("opens for a full member", async () => {
    currentUser.mockResolvedValue(member);
    await expect(BrandLabPage()).resolves.toBeTruthy();
    expect(recentHomes).toHaveBeenCalledOnce();
  });
});
