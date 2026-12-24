import { describe, expect, it } from "vitest";
import { applicationApprovalBlocker, applicationIdentityStatus } from "../hq-application-review";

const pending = {
  memberStatus: "pending" as const, idCheckStatus: "none", isBanned: false,
  invitedById: "inviter", communityActivationRequired: true, communityEntrySource: "invitation" as const,
  joinRequestedAt: new Date(), onboardingProfileAt: new Date(), houseRulesAcceptedAt: new Date(),
  onboardingCompletedAt: null, applicationFollowupRequestedAt: null, applicationFollowupAnsweredAt: null,
  accountEmailRequired: true, accountEmailVerifiedAt: null,
};

describe("HQ application approval statuses", () => {
  it.each([
    [undefined, "Incomplete", "Identity verification must be completed first."],
    ["expired", "Expired", "The applicant needs to restart identity verification."],
    ["pending", "Processing", "Waiting for the verification result."],
    ["inconclusive", "Needs another check", "Identity verification did not pass. The applicant needs another check."],
  ])("explains the %s attempt", (attempt, label, explanation) => {
    expect(applicationIdentityStatus(pending.idCheckStatus, attempt)).toBe(label);
    expect(applicationApprovalBlocker(pending, attempt)).toBe(explanation);
  });

  it("keeps verified approval independent of email activation", () => {
    const verified = { ...pending, idCheckStatus: "verified" };
    expect(applicationIdentityStatus(verified.idCheckStatus, "expired")).toBe("Verified");
    expect(applicationApprovalBlocker(verified)).toBeNull();
  });

  it("preserves the manual and follow-up paths", () => {
    expect(applicationApprovalBlocker(pending, undefined, true)).toBe("Review the submitted identity check first.");
    expect(applicationApprovalBlocker({ ...pending, applicationFollowupRequestedAt: new Date() }, "pending"))
      .toBe("Waiting for the applicant to answer the follow-up question.");
  });

  it("preserves legacy approval before identity", () => {
    expect(applicationApprovalBlocker({ ...pending, communityActivationRequired: false, invitedById: null })).toBeNull();
  });
});
