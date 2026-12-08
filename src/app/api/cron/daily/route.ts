import { expirePendingIdChecks } from "@/lib/id-check";
import { pauseOffersWithExpiredMembership } from "@/lib/publishing-rights";
import { expireStaleListings } from "@/lib/listings";
import { syncListingPost, sendReviewRequests, retryTelegramPosts } from "@/lib/bot";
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
  const idChecks = await expirePendingIdChecks();
  const expired = await expireStaleListings();
  const paused = await pauseOffersWithExpiredMembership();
  for (const id of [...expired, ...paused]) await syncListingPost(id);
  const telegram = await retryTelegramPosts();
  const deletionCleanup = await processDeletionCleanup();
  const reviewRequests = await sendReviewRequests();
  const notices = await sendMemberNotices();
  return Response.json({
    expired: expired.length, paused: paused.length, idChecks, reviewRequests, notices, telegram, deletionCleanup,
  });
}
