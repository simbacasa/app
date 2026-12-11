import { countActiveOffers, LIMITS, PostLimitError, postLimitResponse, withPostOwnerLock } from "@/lib/post-limits";
import { and, eq } from "drizzle-orm";
import { after } from "next/server";
import { getDb } from "@/db";
import { reports, housingRequests, listings, users } from "@/db/schema";
import { requireAdmin, authErrorResponse } from "@/lib/session";
import { reviewJoinRequest } from "@/lib/invites";
import { reviewIdCheck } from "@/lib/id-check";
import { markFeedbackHandled } from "@/lib/stay-feedback";
import { onMemberApproved, onMemberRejected, onIdChecked, syncListingPost, syncSearchPost } from "@/lib/bot";

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const { action, reportId, listingId, hostId, userId, feedbackId } = (await request.json()) as {
      action?: string; reportId?: number; listingId?: number; hostId?: string; userId?: string;
      feedbackId?: number;
    };

    const db = getDb();
    const now = Date.now();

    switch (action) {
      case "dismiss":
        await db.update(reports)
          .set({ status: "dismissed", resolvedAt: now })
          .where(eq(reports.id, reportId!));
        break;

      case "hide":
        await db.update(listings).set({ status: "hidden", updatedAt: now })
          .where(eq(listings.id, listingId!));
        await db.update(reports).set({ status: "actioned", resolvedAt: now })
          .where(eq(reports.id, reportId!));
        after(() => syncListingPost(listingId!));
        break;

      case "unhide": {
        if (!Number.isInteger(listingId) || !listingId || listingId < 1 || listingId > 2_147_483_647) {
          return Response.json({ error: "Unknown listing." }, { status: 400 });
        }
        const [listing] = await db.select({ hostId: listings.hostId }).from(listings)
          .where(eq(listings.id, listingId));
        if (!listing) return Response.json({ error: "Unknown listing." }, { status: 404 });

        const restored = await withPostOwnerLock(listing.hostId, async (tx) => {
          const [current] = await tx.select({ status: listings.status }).from(listings)
            .where(and(eq(listings.id, listingId), eq(listings.hostId, listing.hostId)));
          if (current?.status !== "hidden") return false;
          if (await countActiveOffers(tx, listing.hostId) >= LIMITS.offer) throw new PostLimitError("offer");
          await tx.update(listings).set({ status: "published", updatedAt: now })
            .where(and(eq(listings.id, listingId), eq(listings.status, "hidden")));
          return true;
        });
        if (!restored) return Response.json({ error: "This listing is no longer hidden." }, { status: 409 });
        after(() => syncListingPost(listingId));
        break;
      }

      case "ban":
        await db.update(users).set({ isBanned: true, updatedAt: new Date(now) })
          .where(eq(users.id, hostId!));
        // Hide everything they posted, not just the reported listing.
        const theirs = await db.update(listings).set({ status: "hidden", updatedAt: now })
          .where(eq(listings.hostId, hostId!)).returning({ id: listings.id });
        const searches = await db.select({ id: housingRequests.id }).from(housingRequests).where(eq(housingRequests.seekerId, hostId!));
        after(async () => {
          for (const listing of theirs) await syncListingPost(listing.id);
          for (const search of searches) await syncSearchPost(search.id);
        });
        await db.update(reports).set({ status: "actioned", resolvedAt: now })
          .where(eq(reports.id, reportId!));
        break;

      case "approve":
      case "reject":
        if (!userId || !(await reviewJoinRequest(userId, action === "approve" ? "member" : "rejected", admin.id))) {
          return Response.json({ error: "That request was already handled." }, { status: 409 });
        }
        after(() => action === "approve" ? onMemberApproved(userId) : onMemberRejected(userId));
        break;

      case "verify-id":
      case "reject-id":
        if (!userId || !(await reviewIdCheck(userId, action === "verify-id" ? "verified" : "rejected", admin.id))) {
          return Response.json({ error: "That ID check was already handled." }, { status: 409 });
        }
        after(() => onIdChecked(userId, action === "verify-id" ? "verified" : "rejected"));
        break;

      // "Something wasn't right" after a stay: an admin has looked into it.
      case "feedback-handled":
        if (!Number.isInteger(feedbackId) || !(await markFeedbackHandled(feedbackId!, admin.id))) {
          return Response.json({ error: "That was already handled." }, { status: 409 });
        }
        break;

      default:
        return Response.json({ error: "Unknown action." }, { status: 400 });
    }

    return Response.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error) ?? postLimitResponse(error) ?? Response.json(
      { error: "Couldn't do that." }, { status: 500 },
    );
  }
}
