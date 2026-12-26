import { describe, expect, it } from "vitest";
import { approvedMemberActivationStatus, applicationApprovalBlocker, applicationIdentityStatus, applicationReviewCase, applicationReviewTiming } from "../hq-application-review";

const pending = {
  memberStatus: "pending" as const, idCheckStatus: "none" as const, isBanned: false,
  invitedById: "inviter", communityActivationRequired: true, communityEntrySource: "invitation" as const,
  joinRequestedAt: new Date(), onboardingProfileAt: new Date(), houseRulesAcceptedAt: new Date(),
  onboardingCompletedAt: null, applicationFollowupRequestedAt: null, applicationFollowupAnsweredAt: null,
  accountEmailRequired: true, accountEmailVerifiedAt: null,
};

describe("HQ application approval statuses", () => {
  it.each([
    [undefined, "Not started", "Identity verification must be completed first."],
    ["expired", "Expired", "The applicant needs to restart identity verification."],
    ["pending", "Pending", "The verification result is pending. Check the current status."],
    ["inconclusive", "Needs another check", "Identity verification did not pass. The applicant needs another check."],
  ])("explains the %s attempt", (attempt, label, explanation) => {
    expect(applicationIdentityStatus(pending.idCheckStatus, attempt)).toBe(label);
    expect(applicationApprovalBlocker(pending, attempt)).toBe(explanation);
  });

  it.each([
    ["Not Started", "Not started"],
    ["In Progress", "Awaiting applicant"],
    ["Awaiting User", "Awaiting applicant"],
    ["In Review", "Needs review in Didit"],
    ["Processing", "Processing"],
    ["Declined", "Unsuccessful"],
    ["Expired", "Expired"],
    ["Approved", "Provider approved · SimbaCasa update pending"],
  ])("labels %s from the provider without granting community approval", (status, label) => {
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
      expect(review.identity).toBe("Provider approved · SimbaCasa update pending");
      expect(review.nextStep).toEqual({ kind: "sync", label: "HQ · Check verification sync" });
      expect(review.approvalBlocker).not.toBeNull();
    },
  );

  it("sends a check Didit flagged to the team, not back to the applicant", () => {
    const review = applicationReviewCase(pending, { community: true, manualCheck: false, attempt: "inconclusive", diditReview: true });
    expect(review).toMatchObject({ identity: "Needs review in Didit", nextStep: { label: "HQ · Review the check in Didit" } });
    expect(review.approvalBlocker).toBe("Didit flagged this check. Approve or decline it in Didit.");
    // Once the reviewer has decided, Didit's own answer wins over what we saved.
    expect(applicationReviewCase(pending, { community: true, manualCheck: false, attempt: "inconclusive", diditReview: true,
      providerStatus: "Declined" }).identity).toBe("Unsuccessful");
  });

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

describe("HQ review timing", () => {
  const submitted = new Date("2026-12-10T12:00:00Z");
  const checked = new Date("2026-12-20T12:00:00Z");
  const reply = new Date("2026-12-22T12:00:00Z");
  const now = new Date("2026-12-24T12:00:00Z");
  const applicant = { ...pending, joinRequestedAt: submitted, onboardingProfileAt: submitted,
    houseRulesAcceptedAt: submitted, idCheckStatus: "verified", idCheckedAt: checked };
  const options = { community: true, manualCheck: false };

  it("counts time ready from verification or a later follow-up reply", () => {
    expect(applicationReviewTiming(applicant, applicationReviewCase(applicant, options), null, undefined, now))
      .toEqual({ label: "Ready since", since: checked });
    const replied = { ...applicant, applicationFollowupRequestedAt: checked, applicationFollowupAnsweredAt: reply };
    expect(applicationReviewTiming(replied, applicationReviewCase(replied, options), null, undefined, now)?.since).toEqual(reply);
  });

  it("uses the follow-up request and manual submission dates for their own states", () => {
    const waiting = { ...applicant, applicationFollowupRequestedAt: checked };
    expect(applicationReviewTiming(waiting, applicationReviewCase(waiting, options), null, undefined, now))
      .toEqual({ label: "Waiting since", since: checked });
    const manual = applicationReviewCase(applicant, { ...options, manualCheck: true });
    expect(applicationReviewTiming(applicant, manual, reply, undefined, now))
      .toEqual({ label: "Ready since", since: reply });
  });

  it("uses a recorded sync result time and omits unavailable readiness dates", () => {
    const unknown = { ...applicant, idCheckedAt: null };
    expect(applicationReviewTiming(unknown, applicationReviewCase(unknown, options), null, undefined, now)).toBeNull();
    const pendingSync = { ...unknown, idCheckStatus: "none" };
    const sync = applicationReviewCase(pendingSync, { ...options, attempt: "verified" });
    expect(applicationReviewTiming(pendingSync, sync, null, { status: "verified", resolvedAt: checked, expiresAt: reply }, now))
      .toEqual({ label: "Waiting since", since: checked });
    expect(applicationReviewTiming(pendingSync, sync, null, undefined, now)).toBeNull();
  });
});

it("distinguishes confirmed approval from email confirmation and activation", () => {
  const approved = { ...pending, memberStatus: "member" as const, idCheckStatus: "verified" as const };
  expect(approvedMemberActivationStatus(approved)).toBe("Waiting for email confirmation");
  const confirmed = { ...approved, accountEmailVerifiedAt: new Date() };
  expect(approvedMemberActivationStatus(confirmed)).toBe("Waiting for the member to activate their profile");
  expect(approvedMemberActivationStatus({ ...confirmed, communityActivatedAt: new Date() })).toBeNull();
  expect(approvedMemberActivationStatus(pending)).toBeNull();
});
