import { sendWaitingEmails } from "@/lib/catch-up";
import { sendDailyMatchNotifications } from "@/lib/match-notifications";
import { pruneSharedInvitationRequests, retrySharedInvitationNews } from "@/lib/shared-invitation-requests";
import { runCityArtworkJobs } from "@/lib/city-artwork-jobs";
import { reconcileHostedIdentity } from "@/lib/identity-check-status";
import { captureMissingIdentityCodes } from "@/lib/identity-code";
import { queueAgedSandboxEvidence } from "@/lib/identity-provider";
import { expirePendingIdentityEvidence } from "@/lib/id-check";
import { retrySupportNotifications } from "@/lib/support-notifications";
import { pruneSupportRateLimits } from "@/lib/support-rate";
import { expireHqSafetyFlags } from "@/lib/hq-member-safety";
import { dispatchMembershipNotices } from "@/lib/telegram-membership";
import { reconcileListingVisibility } from "@/lib/membership-visibility";
import { sendInvitationNotices } from "@/lib/invitation-notices";
import { prunePublishingExtractions } from "@/lib/publishing-extraction-limit";
import { turnoverReview } from "@/lib/membership-turnover";
import { syncSuspendedRenewals } from "@/lib/member-removal";
import { closeUnpaidRenewals, reconcileRecurringMemberships } from "@/lib/membership-renewal";
import { queueCardExpiryEmails } from "@/lib/card-expiry";
import { retryDeclarationConfirmations } from "@/lib/membership-declaration";
import { membershipPaymentsEnabled } from "@/lib/membership-contract";
import { billingEmailDeliveryCounts } from "@/lib/billing-email";
import { sendBillingEmail, sendMembershipMail } from "@/lib/membership-mail";
import { expireListingPeriods } from "@/lib/listing-lifecycle";
import { syncListingPost, syncSearchPost, sendReviewRequests, retryApplicationNews, retryTelegramPosts } from "@/lib/bot";
import { processDeletionCleanup } from "@/lib/account-deletion";
import { runDataRetention } from "@/lib/data-retention";
import { retryGroupAccess } from "@/lib/group-access";
import { askAboutEndedPosts, retryClaimNews } from "@/lib/stay-claim-news";
import { retryStayNews, sendReviewNews } from "@/lib/stay-news";
import { sendMemberNotices } from "@/lib/member-notices";
import { reportError } from "@/lib/report-error";

/**
 * Once a day (vercel.json): archive places whose dates have all passed, and
 * take their posts out of the group; retry group posts that failed and cleanup left over from deleted accounts;
 * delete what we have kept long enough (src/lib/data-retention.ts); ask people whose stay just ended to
 * review each other (once the bot is set up); send the paid-publishing
 * announcement, reminder and membership-ending messages (src/lib/member-notices.ts). Vercel sends CRON_SECRET as a bearer
 * token; anyone else gets a 401.
 */
export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  // Each step runs on its own: one failure is logged and reported, and the
  // later steps (deletion cleanup, notices, emails) still run.
  const failed: string[] = [];
  const started = Date.now();
  async function step<T>(name: string, run: () => Promise<T>, fallback: T, logDetails = true): Promise<T> {
    try {
      return await run();
    } catch (error) {
      failed.push(name);
      console.error(`daily cron: ${name} failed`, logDetails ? error : undefined);
      reportError(logDetails ? error : null, `Daily job: ${name.split(":")[0]}`);
      return fallback;
    }
  }
  const syncPosts = async (name: string, posts: { id: number; kind: string }[]) => {
    for (const post of posts) {
      await step(`${name}:${post.id}`, () => post.kind === "offer" ? syncListingPost(post.id) : syncSearchPost(post.id), undefined);
    }
  };

  const expiredSafetyFlags = await step("expireHqSafetyFlags", expireHqSafetyFlags, null);
  await step("prunePublishingExtractions", prunePublishingExtractions, undefined);
  const expired = await step("expireListingPeriods", expireListingPeriods, []);
  await syncPosts("syncExpiredPost", expired);
  const billingReconciliation = await step("reconcileRecurringMemberships", reconcileRecurringMemberships, null);
  await step("dispatchMembershipNotices", () => dispatchMembershipNotices(), undefined);
  const listingVisibility = await step("reconcileListingVisibility", reconcileListingVisibility, []);
  await syncPosts("syncVisibilityPost", listingVisibility);
  // Reconciliation can restore posts after the original reactivation notice.
  await step("dispatchMembershipNoticesAfterVisibility", () => dispatchMembershipNotices(), undefined);
  const expiredIdentityEvidence = await step("expirePendingIdentityEvidence", expirePendingIdentityEvidence, null, false);
  // Ask about open checks first: once the documents are queued for deletion, a late pass no longer counts.
  await step("reconcileHostedIdentity", reconcileHostedIdentity, null, false);
  await step("captureMissingIdentityCodes", captureMissingIdentityCodes, null, false);
  const sandboxEvidenceQueued = await step("queueAgedSandboxEvidence", queueAgedSandboxEvidence, null, false);
  // Before the queue is worked through, so photos and group posts of anything deleted go today.
  const dataRetention = await step("runDataRetention", () => runDataRetention(), null, false);
  if (dataRetention?.failed.length) {
    failed.push("runDataRetention");
    reportError(null, "Daily job: runDataRetention");
  }
  const deletionCleanup = await step("processDeletionCleanup", processDeletionCleanup, null, false);
  await step("sendWaitingEmails", () => sendWaitingEmails(started + 100_000), 0);
  const reviewRequests = await step("sendReviewRequests", sendReviewRequests, null);
  const notices = await step("sendMemberNotices", sendMemberNotices, null);
  const invitationNotices = await step("sendInvitationNotices", sendInvitationNotices, null);
  await step("retryGroupAccess", retryGroupAccess, 0);
  await step("retryApplicationNews", () => retryApplicationNews(), undefined);
  // Before the news about recorded stays: a confirmed claim has its own words for the guest.
  await step("retryClaimNews", retryClaimNews, undefined);
  await step("retryStayNews", () => retryStayNews(), undefined);
  const outcomesAsked = await step("askAboutEndedPosts", askAboutEndedPosts, null);
  await step("sendReviewNews", () => sendReviewNews(), undefined);
  await step("retrySharedInvitationNews", () => retrySharedInvitationNews(), undefined);
  await step("syncSuspendedRenewals", syncSuspendedRenewals, 0);
  const unpaidRenewalsEnded = await step("closeUnpaidRenewals", closeUnpaidRenewals, null);
  await step("sendDailyMatchNotifications", sendDailyMatchNotifications, null);
  const billingEnabled = membershipPaymentsEnabled();
  const declarations = billingEnabled ? await step("retryDeclarationConfirmations", retryDeclarationConfirmations, null) : 0;
  await step("queueCardExpiryEmails", () => queueCardExpiryEmails(), 0);
  const membershipEmails = await step("sendMembershipMail", () => sendMembershipMail(), null);
  const membershipEmailDelivery = billingEnabled ? await step("billingEmailDeliveryCounts", billingEmailDeliveryCounts, null) : {};
  const taxAlert = await step("taxTurnoverReview", async () => {
    const taxInbox = process.env.MEMBERSHIP_TAX_REPORT_INBOX;
    const report = turnoverReview();
    return Boolean(taxInbox && (report.missing || report.stale || report.level !== "none") && await sendBillingEmail(
      `membership-tax-review:${new Date().toISOString().slice(0, 10)}:${report.level}:${report.missing}:${report.stale}`,
      taxInbox,
      "VAT turnover review (test billing)",
      `Review: ${report.level}. Missing company turnover data: ${report.missing ? "yes" : "no"}. Current report needs refreshing: ${report.stale ? "yes" : "no"}.\n` +
        report.years.map((year) => `${year.year}: ${year.relevantNetCents === null ? "incomplete" : (year.relevantNetCents / 100).toFixed(2) + " EUR net"}`).join("\n"),
    ));
  }, false);
  await Promise.all([
    step("retrySupportNotifications", retrySupportNotifications, undefined, false),
    step("pruneSupportRateLimits", pruneSupportRateLimits, undefined, false),
  ]);
  await step("pruneSharedInvitationRequests", pruneSharedInvitationRequests, undefined);
  // Near the end, because after a rush Telegram makes us wait between posts.
  const telegram = await step("retryTelegramPosts", () => retryTelegramPosts(started + 200_000), null);
  const cityArtwork = await step("cityArtwork", runCityArtworkJobs, null, false);
  if (cityArtwork === "failed") {
    failed.push("cityArtwork");
    reportError(null, "Daily job: cityArtwork");
  }
  return Response.json({
    cityArtwork, failed, expiredIdentityEvidence, sandboxEvidenceQueued, expiredSafetyFlags, expired: expired.length, billingReconciliation, membershipVisibilityChanged: listingVisibility.length, reviewRequests, notices, outcomesAsked, unpaidRenewalsEnded, membershipEmails, membershipEmailDelivery, taxAlert, declarations, telegram, dataRetention, deletionCleanup, invitationNotices,
  }, { status: failed.length ? 500 : 200 });
}
