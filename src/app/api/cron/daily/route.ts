import { expireStaleListings } from "@/lib/listings";
import { syncListingPost, sendReviewRequests, retryTelegramPosts } from "@/lib/bot";
import { processDeletionCleanup } from "@/lib/account-deletion";
import { pausePostsWithoutRight } from "@/lib/publishing-rights";

/**
 * Once a day (vercel.json): archive places whose dates have all passed, and
 * take their posts out of the group; pause posts that need a membership that
 * has run out; retry group posts that failed and cleanup left over from deleted accounts; ask people whose stay just ended to
 * review each other (once the bot is set up). Vercel sends CRON_SECRET as a bearer
 * token; anyone else gets a 401.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const expired = await expireStaleListings();
  for (const id of expired) await syncListingPost(id);
  // Posts that need an annual membership their owner no longer has are paused
  // (launch-free posts are never touched).
  const paused = await pausePostsWithoutRight();
  for (const id of paused.offers) await syncListingPost(id);
  const telegram = await retryTelegramPosts();
  const deletionCleanup = await processDeletionCleanup();
  const reviewRequests = await sendReviewRequests();
  return Response.json({
    expired: expired.length, reviewRequests, telegram, deletionCleanup,
    pausedForMembership: { offers: paused.offers.length, searches: paused.searches.length },
  });
}
