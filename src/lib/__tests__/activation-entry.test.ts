import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "@/db/schema";
import ActivateCommunity from "@/app/join/activate/page";
import { currentUser } from "../session";

vi.mock("../session", () => ({ currentUser: vi.fn() }));
vi.mock("../community-joining", () => ({ joiningCheckoutEnabled: () => true }));
vi.mock("../membership-tax", () => ({ joiningTaxNote: () => null }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/navigation", () => ({
  redirect: (destination: string): never => { throw new Error(destination); },
}));

describe("activation link entry", () => {
  const submitted = new Date();
  const applicant = {
    id: "applicant", memberStatus: "pending", idCheckStatus: "verified", isBanned: false,
    onboardingProfileAt: submitted, houseRulesAcceptedAt: submitted, onboardingCompletedAt: null,
    accountEmailVerifiedAt: submitted, accountEmailRequired: true, communityApprovedAt: null,
    communityActivationRequired: true, communityActivatedAt: null,
    communityEntrySource: "invitation", joinRequestedAt: submitted, onboardingReturnPath: "/listing/42",
  } satisfies Partial<User>;

  beforeEach(() => vi.mocked(currentUser).mockReset());

  it("preserves the approval destination through a fresh sign-in", async () => {
    vi.mocked(currentUser).mockResolvedValue(null);
    await expect(ActivateCommunity({ searchParams: Promise.resolve({ next: "/listing/42", lang: "de" }) }))
      .rejects.toThrow("/sign-in?next=%2Fjoin%2Factivate%3Flang%3Dde%26next%3D%252Flisting%252F42");
  });

  it("resumes a pending applicant without letting the approval link change eligibility", async () => {
    vi.mocked(currentUser).mockResolvedValue(applicant as User);
    await expect(ActivateCommunity({ searchParams: Promise.resolve({}) })).rejects.toThrow("/join?next=%2Flisting%2F42");
  });

  it.each([undefined, "return", "activated"])("sends a returning active account to the intended destination (%s)", async status => {
    vi.mocked(currentUser).mockResolvedValue({
      ...applicant, memberStatus: "member", communityApprovedAt: submitted,
      communityActivatedAt: submitted, onboardingCompletedAt: submitted,
    } as User);
    await expect(ActivateCommunity({ searchParams: Promise.resolve({ status, next: "/listing/10" }) }))
      .rejects.toThrow("/listing/10");
  });
});
