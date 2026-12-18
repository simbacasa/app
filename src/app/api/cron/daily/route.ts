import { retrySupportNotifications } from "@/lib/support-notifications";
import { pruneSupportRateLimits } from "@/lib/support-rate";
import { expireHqSafetyFlags } from "@/lib/hq-member-safety";
import { dispatchMembershipNotices } from "@/lib/telegram-membership";
import { reconcileListingVisibility } from "@/lib/membership-visibility";
import { sendInvitationNotices } from "@/lib/invitation-notices";
import { sendDailyPublicationSummary } from "@/lib/telegram-publication-summary";
import { prunePublishingExtractions } from "@/lib/publishing-extraction-limit";
import { turnoverReview } from "@/lib/membership-turnover";
import { closeUnpaidRenewals, reconcileRecurringMemberships } from "@/lib/membership-renewal";
import { retryDeclarationConfirmations } from "@/lib/membership-declaration";
import { renewalTestEnabled } from "@/lib/membership-contract";
import { billingEmailDeliveryCounts } from "@/lib/billing-email";
import { sendBillingEmail, sendMembershipMail } from "@/lib/membership-mail";
import { expireListingPeriods } from "@/lib/listing-lifecycle";
import { syncListingPost, syncSearchPost, sendReviewRequests, retryTelegramPosts } from "@/lib/bot";
import { processDeletionCleanup } from "@/lib/account-deletion";
import { sendMemberNotices } from "@/lib/member-notices";

/**
 * Once a day (vercel.json): archive places whose dates have all passed, and
 * take their posts out of the group; retry group posts that failed and cleanup left over from deleted accounts; ask people whose stay just ended to
 * review each other (once the bot is set up); send the paid-publishing
 * announcement, reminder and membership-ending messages (src/lib/member-notices.ts). Vercel sends CRON_SECRET as a bearer
 * token; anyone else gets a 401.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const expiredSafetyFlags = await expireHqSafetyFlags();
  await prunePublishingExtractions();
  const expired = await expireListingPeriods();
  for (const post of expired) {
    if (post.kind === "offer") await syncListingPost(post.id);
    else await syncSearchPost(post.id);
  }
  const billingReconciliation = await reconcileRecurringMemberships();
  await dispatchMembershipNotices();
  const listingVisibility = await reconcileListingVisibility();
  for (const post of listingVisibility) {
    if (post.kind === "offer") await syncListingPost(post.id);
    else await syncSearchPost(post.id);
  }
  // Reconciliation can restore posts after the original reactivation notice.
  await dispatchMembershipNotices();
  const telegram = await retryTelegramPosts();
  const deletionCleanup = await processDeletionCleanup();
  const reviewRequests = await sendReviewRequests();
  const notices = await sendMemberNotices();
  const invitationNotices = await sendInvitationNotices();
  const unpaidRenewalsEnded = await closeUnpaidRenewals();
  const publicationSummary = await sendDailyPublicationSummary();
  const billingTestEnabled = renewalTestEnabled();
  const declarations = billingTestEnabled ? await retryDeclarationConfirmations() : 0;
  const membershipEmails = await sendMembershipMail();
  const membershipEmailDelivery = billingTestEnabled ? await billingEmailDeliveryCounts() : {};
  const taxInbox = process.env.MEMBERSHIP_TAX_REPORT_INBOX;
  const report = turnoverReview();
  const taxAlert = Boolean(taxInbox && (report.missing || report.stale || report.level !== "none") && await sendBillingEmail(
    `membership-tax-review:${new Date().toISOString().slice(0, 10)}:${report.level}:${report.missing}:${report.stale}`,
    taxInbox,
    "SimbaCasa test billing: VAT turnover review",
    `Review: ${report.level}. Missing company turnover data: ${report.missing ? "yes" : "no"}. Current report needs refreshing: ${report.stale ? "yes" : "no"}.\n` +
      report.years.map((year) => `${year.year}: ${year.relevantNetCents === null ? "incomplete" : (year.relevantNetCents / 100).toFixed(2) + " EUR net"}`).join("\n"),
  ));
  await Promise.allSettled([retrySupportNotifications(), pruneSupportRateLimits()]);
  return Response.json({
    expiredSafetyFlags, expired: expired.length, billingReconciliation, membershipVisibilityChanged: listingVisibility.length, reviewRequests, notices, unpaidRenewalsEnded, membershipEmails, membershipEmailDelivery, taxAlert, declarations, telegram, deletionCleanup, publicationSummary, invitationNotices,
  });
}
