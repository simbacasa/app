import { describe, expect, it } from "vitest";
import { applicationApprovalBlocker, applicationIdentityStatus, applicationReviewCase } from "../hq-application-review";

const pending = {
  memberStatus: "pending" as const, idCheckStatus: "none", isBanned: false,
  invitedById: "inviter", communityActivationRequired: true, communityEntrySource: "invitation" as const,
  joinRequestedAt: new Date(), onboardingProfileAt: new Date(), houseRulesAcceptedAt: new Date(),
  onboardingCompletedAt: null, applicationFollowupRequestedAt: null, applicationFollowupAnsweredAt: null,
  accountEmailRequired: true, accountEmailVerifiedAt: null,
};

describe("HQ application approval statuses", () => {
  it.each([
    [undefined, "Not started", "Identity verification must be completed first."],
    ["expired", "Expired", "The applicant needs to restart identity verification."],
    ["pending", "Pending", "The verification result is pending. Check Didit for the current status."],
    ["inconclusive", "Needs another check", "Identity verification did not pass. The applicant needs another check."],
  ])("explains the %s attempt", (attempt, label, explanation) => {
    expect(applicationIdentityStatus(pending.idCheckStatus, attempt)).toBe(label);
    expect(applicationApprovalBlocker(pending, attempt)).toBe(explanation);
  });

  it.each([
    ["Not Started", "Not started"],
    ["In Progress", "Awaiting applicant"],
    ["Awaiting User", "Awaiting applicant"],
    ["In Review", "Processing"],
    ["Declined", "Unsuccessful"],
    ["Expired", "Expired"],
    ["Approved", "Awaiting sync"],
  ])("labels Didit %s without granting community approval", (status, label) => {
    expect(applicationIdentityStatus("none", "pending", status)).toBe(label);
    expect(applicationApprovalBlocker(pending, "pending", false, status)).not.toBeNull();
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

describe("HQ review queue cases", () => {
  it.each([{ attempt: "verified" }, { attempt: "pending", providerStatus: "Approved" }])(
    "identifies a provider-approved check awaiting SimbaCasa sync (%j)",
    provider => {
      const review = applicationReviewCase(pending, { community: true, manualCheck: false, ...provider });
      expect(review.identity).toBe("Awaiting sync");
      expect(review.nextStep).toEqual({ kind: "sync", label: "HQ · Check verification sync" });
      expect(review.approvalBlocker).not.toBeNull();
    },
  );

  it("moves the same case into community review once SimbaCasa records verification", () => {
    const review = applicationReviewCase({ ...pending, idCheckStatus: "verified" }, {
      community: true, manualCheck: false, attempt: "verified",
    });
    expect(review.identity).toBe("Verified");
    expect(review.nextStep.kind).toBe("ready");
    expect(review.approvalBlocker).toBeNull();
  });

  it("shows who acts on expired checks, manual submissions and unanswered follow-ups", () => {
    expect(applicationReviewCase(pending, { community: true, manualCheck: false, attempt: "expired" }).nextStep.label)
      .toBe("Applicant · Restart identity verification");
    expect(applicationReviewCase(pending, { community: true, manualCheck: true }).nextStep.kind).toBe("manual");
    expect(applicationReviewCase({ ...pending, applicationFollowupRequestedAt: new Date() }, {
      community: true, manualCheck: true,
    }).nextStep.label).toBe("Applicant · Reply to the follow-up");
  });
});
