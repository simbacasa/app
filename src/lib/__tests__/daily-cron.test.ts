import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const calls: string[] = [];
const ok = (name: string, value: unknown = 0) => vi.fn(async () => { calls.push(name); return value; });

vi.mock("@/lib/id-check", () => ({ expirePendingIdentityEvidence: ok("expirePendingIdentityEvidence") }));
vi.mock("@/lib/identity-code", () => ({ captureMissingIdentityCodes: ok("captureMissingIdentityCodes") }));
vi.mock("@/lib/identity-provider", () => ({ queueAgedSandboxEvidence: ok("queueAgedSandboxEvidence") }));
vi.mock("@/lib/identity-check-status", () => ({ reconcileHostedIdentity: ok("reconcileHostedIdentity") }));
vi.mock("@/lib/support-notifications", () => ({ retrySupportNotifications: ok("retrySupportNotifications") }));
vi.mock("@/lib/shared-invitation-requests", () => ({ pruneSharedInvitationRequests: ok("pruneSharedInvitationRequests"), retrySharedInvitationNews: ok("retrySharedInvitationNews") }));
vi.mock("@/lib/support-rate", () => ({ pruneSupportRateLimits: ok("pruneSupportRateLimits") }));
vi.mock("@/lib/hq-member-safety", () => ({ expireHqSafetyFlags: vi.fn(async () => { throw new Error("db down"); }) }));
vi.mock("@/lib/telegram-membership", () => ({ dispatchMembershipNotices: ok("dispatchMembershipNotices") }));
vi.mock("@/lib/membership-visibility", () => ({ reconcileListingVisibility: ok("reconcileListingVisibility", []) }));
vi.mock("@/lib/invitation-notices", () => ({ sendInvitationNotices: ok("sendInvitationNotices") }));
vi.mock("@/lib/publishing-extraction-limit", () => ({ prunePublishingExtractions: ok("prunePublishingExtractions") }));
vi.mock("@/lib/membership-turnover", () => ({ turnoverReview: () => ({ missing: false, stale: false, level: "none", years: [] }) }));
vi.mock("@/lib/membership-renewal", () => ({ closeUnpaidRenewals: ok("closeUnpaidRenewals"), reconcileRecurringMemberships: ok("reconcileRecurringMemberships") }));
vi.mock("@/lib/card-expiry", () => ({ queueCardExpiryEmails: ok("queueCardExpiryEmails") }));
vi.mock("@/lib/membership-declaration", () => ({ retryDeclarationConfirmations: ok("retryDeclarationConfirmations") }));
vi.mock("@/lib/membership-contract", async importOriginal => ({
  ...await importOriginal<typeof import("../membership-contract")>(),
  membershipPaymentsEnabled: () => false,
}));
vi.mock("@/lib/billing-email", () => ({ billingEmailDeliveryCounts: ok("billingEmailDeliveryCounts") }));
vi.mock("@/lib/membership-mail", () => ({ sendBillingEmail: ok("sendBillingEmail"), sendMembershipMail: ok("sendMembershipMail") }));
vi.mock("@/lib/listing-lifecycle", () => ({ expireListingPeriods: ok("expireListingPeriods", [{ id: 1, kind: "offer" }, { id: 2, kind: "search" }]) }));
vi.mock("@/lib/bot", () => ({
  syncListingPost: vi.fn(async () => { throw new Error("telegram down"); }),
  syncSearchPost: ok("syncSearchPost"),
  sendReviewRequests: ok("sendReviewRequests"),
  retryApplicationNews: ok("retryApplicationNews"),
  retryTelegramPosts: ok("retryTelegramPosts"),
}));
vi.mock("@/lib/stay-claim-news", () => ({ retryClaimNews: vi.fn(async () => undefined), askAboutEndedPosts: vi.fn(async () => 0) }));
vi.mock("@/lib/stay-news", () => ({ retryStayNews: ok("retryStayNews"), sendReviewNews: ok("sendReviewNews") }));
vi.mock("@/lib/catch-up", () => ({ sendWaitingEmails: ok("sendWaitingEmails") }));
vi.mock("@/lib/account-deletion", () => ({ processDeletionCleanup: ok("processDeletionCleanup") }));
vi.mock("@/lib/data-retention", () => ({ runDataRetention: ok("runDataRetention", { counts: {}, failed: [] }) }));
vi.mock("@/lib/match-notifications", () => ({ sendDailyMatchNotifications: ok("sendDailyMatchNotifications") }));
vi.mock("@/lib/member-notices", () => ({ sendMemberNotices: ok("sendMemberNotices") }));

vi.mock("@/lib/listing-reconfirmation", () => ({
  dueConfirmationNotices: ok("dueConfirmationNotices"),
  pauseUnconfirmedPosts: ok("pauseUnconfirmedPosts"),
}));

describe("daily cron", () => {
  beforeEach(() => { calls.length = 0; vi.stubEnv("CRON_SECRET", "s"); vi.spyOn(console, "error").mockImplementation(() => {}); });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("runs on hosted staging without an extra switch, like production", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    const { GET } = await import("@/app/api/cron/daily/route");
    await GET(new Request("https://x/api/cron/daily", { headers: { authorization: "Bearer s" } }));
    expect(calls).toContain("expireListingPeriods");
    expect(calls).toContain("sendMemberNotices");
    expect(calls).toContain("sendDailyMatchNotifications");
    expect(calls).not.toContain("dueConfirmationNotices");
    expect(calls).not.toContain("pauseUnconfirmedPosts");
  });

  it("runs every later step when an earlier one fails, and reports the failures", async () => {
    const { GET } = await import("@/app/api/cron/daily/route");
    const response = await GET(new Request("https://x/api/cron/daily", { headers: { authorization: "Bearer s" } }));
    const body = await response.json();
    expect(response.status).toBe(500);
    expect(body.failed).toEqual(["expireHqSafetyFlags", "syncExpiredPost:1"]);
    expect(calls).toContain("expireListingPeriods");
    expect(calls).not.toContain("dueConfirmationNotices");
    expect(calls).not.toContain("pauseUnconfirmedPosts");
    expect(calls).toContain("syncSearchPost");
    expect(calls).toContain("expirePendingIdentityEvidence");
    expect(calls).toContain("queueAgedSandboxEvidence");
    expect(calls).toContain("processDeletionCleanup");
    expect(calls).toContain("reconcileHostedIdentity");
    expect(calls).toContain("retryApplicationNews");
    expect(calls).toContain("retryStayNews");
    expect(calls).toContain("retrySharedInvitationNews");
    expect(calls).toContain("sendMembershipMail");
    expect(calls).toContain("retrySupportNotifications");
    expect(calls).toContain("sendWaitingEmails");
    expect(calls).toContain("retryTelegramPosts");
  });
});
