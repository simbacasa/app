import { expireStaleListings } from "@/lib/listings";
import { syncListingPost, sendReviewRequests, retryTelegramPosts } from "@/lib/bot";
import { processDeletionCleanup } from "@/lib/account-deletion";
import { sendMemberNotices } from "@/lib/member-notices";
import { expireUnreviewedIdChecks } from "@/lib/id-check";

/**
 * Once a day (vercel.json): archive places whose dates have all passed, and
 * take their posts out of the group; retry group posts that failed and cleanup left over from deleted accounts; ask people whose stay just ended to
 * review each other (once the bot is set up); send the paid-publishing
 * announcement, reminder and membership-ending messages (src/lib/member-notices.ts);
 * delete ID photos nobody reviewed within 14 days. Vercel sends CRON_SECRET as a bearer
 * token; anyone else gets a 401.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const expired = await expireStaleListings();
  for (const id of expired) await syncListingPost(id);
  const telegram = await retryTelegramPosts();
  const deletionCleanup = await processDeletionCleanup();
  const reviewRequests = await sendReviewRequests();
  const notices = await sendMemberNotices();
  const idChecksExpired = await expireUnreviewedIdChecks();
  return Response.json({
    expired: expired.length, reviewRequests, notices, idChecksExpired, telegram, deletionCleanup,
  });
}
