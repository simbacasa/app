import { requestApplicationInformation } from "@/lib/application-followup";
import { requireHqWrite, hqCanWrite, recordHqAudit, recordHqOutcome, requireHqIdentityAccess } from "@/lib/hq-session";
import { countActiveOffers, LIMITS, listingCityConflicts, OfferCityLimitError, PostLimitError, postLimitResponse, withPostOwnerLock } from "@/lib/post-limits";
import { and, eq } from "drizzle-orm";
import { after } from "next/server";
import { getDb } from "@/db";
import { reports, housingRequests, listings, users } from "@/db/schema";
import { authErrorResponse, BannedError, MembershipRequiredError, requirePublishingOnboarding } from "@/lib/session";
import { reviewJoinRequest } from "@/lib/invites";
import { reviewIdCheck } from "@/lib/id-check";
import { markFeedbackHandled } from "@/lib/stay-feedback";
import { onApplicationFollowup, onMemberApproved, onMemberRejected, onIdChecked, syncListingPost, syncSearchPost } from "@/lib/bot";

export async function POST(request: Request) {
  try {
    const admin = await requireHqWrite(false, false);
    const { action, reportId, listingId, hostId, userId, feedbackId, reason, question } = (await request.json()) as {
      action?: string; reportId?: number; listingId?: number; hostId?: string; userId?: string;
      feedbackId?: number; reason?: unknown; question?: unknown;
    };

    const reviewActions = ["request-application-info", "approve", "reject", "verify-id", "reject-id", "approve-and-welcome"];
    const ownerActions = ["dismiss", "hide", "unhide", "ban", "feedback-handled", "restore-member"];
    if (!action || ![...reviewActions, ...ownerActions].includes(action)) return Response.json({ error: "Unknown action." }, { status: 400 });
    if (ownerActions.includes(action) && admin.role !== "owner") return Response.json({ error: "HQ owner access required." }, { status: 403 });
    if (action !== "dismiss" && action !== "feedback-handled" && !hqCanWrite(admin)) {
      return Response.json({ error: "Verify again before making this change." }, { status: 403 });
    }
    if (action === "verify-id" || action === "reject-id" || action === "approve-and-welcome") requireHqIdentityAccess(admin);
    const target = userId ?? hostId ?? listingId ?? reportId ?? feedbackId;
    if (typeof target !== "string" && !Number.isInteger(target)) return Response.json({ error: "Choose a record." }, { status: 400 });
    if (admin.lane !== "legacy" && (typeof reason !== "string" || !reason.trim() || reason.length > 500)) return Response.json({ error: "Give a reason of up to 500 characters." }, { status: 400 });
    if (admin.lane !== "legacy") await recordHqAudit(admin.id, action + ":requested", String(action === "hide" || action === "unhide" ? listingId : action === "dismiss" ? reportId : target), typeof reason === "string" ? reason.trim() : null);

    const db = getDb();
    const now = Date.now();

    switch (action) {
      case "request-application-info":
        if (!userId || typeof question !== "string" || !(await requestApplicationInformation(userId, question))) {
          return Response.json({ error: "This application already has an open request, or the question is invalid." }, { status: 409 });
        }
        after(() => onApplicationFollowup(userId));
        break;

      case "dismiss":
        await db.update(reports)
          .set({ status: "dismissed", resolvedAt: now })
          .where(eq(reports.id, reportId!));
        break;

      case "hide":
        await db.update(listings).set({ status: "hidden", updatedAt: now })
          .where(eq(listings.id, listingId!));
        if (reportId) await db.update(reports).set({ status: "actioned", resolvedAt: now })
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
          const [owner] = await tx.select().from(users).where(eq(users.id, listing.hostId)).for("update");
          if (!owner || owner.memberStatus !== "member") throw new MembershipRequiredError();
          if (owner.isBanned) throw new BannedError();
          requirePublishingOnboarding(owner);
          if (await countActiveOffers(tx, listing.hostId) >= LIMITS.offer) throw new PostLimitError("offer");
          if (await listingCityConflicts(tx, listing.hostId, listingId)) throw new OfferCityLimitError();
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
        if (reportId) await db.update(reports).set({ status: "actioned", resolvedAt: now })
          .where(eq(reports.id, reportId!));
        break;

      case "restore-member":
        if (!hostId) return Response.json({ error: "Choose a member." }, { status: 400 });
        await db.update(users).set({ isBanned: false, updatedAt: new Date(now) }).where(eq(users.id, hostId));
        break;

      case "approve":
      case "reject":
        if (!userId || !(await reviewJoinRequest(userId, action === "approve" ? "member" : "rejected", admin.id))) {
          return Response.json({ error: "That request was already handled." }, { status: 409 });
        }
        after(() => action === "approve" ? onMemberApproved(userId) : onMemberRejected(userId));
        break;

      case "verify-id":
      case "approve-and-welcome":
      case "reject-id": {
        const decision = action === "reject-id" ? "rejected" : "verified";
        if (!userId || !(await reviewIdCheck(userId, decision, admin.id,
          action === "approve-and-welcome" ? "pending" : action === "verify-id" && admin.lane !== "legacy" ? "member" : undefined, admin.lane === "local"))) {
          return Response.json({ error: "That ID check was already handled." }, { status: 409 });
        }
        after(async () => {
          await onIdChecked(userId, decision);
          const [offers, searches] = await Promise.all([
            db.select({ id: listings.id }).from(listings)
              .where(and(eq(listings.hostId, userId), eq(listings.status, "published"))),
            db.select({ id: housingRequests.id }).from(housingRequests)
              .where(and(eq(housingRequests.seekerId, userId), eq(housingRequests.status, "open"))),
          ]);
          for (const offer of offers) await syncListingPost(offer.id);
          for (const search of searches) await syncSearchPost(search.id);
        });
        break;
      }

      // "Something wasn't right" after a stay: an admin has looked into it.
      case "feedback-handled":
        if (!Number.isInteger(feedbackId) || !(await markFeedbackHandled(feedbackId!, admin.id))) {
          return Response.json({ error: "That was already handled." }, { status: 409 });
        }
        break;

      default:
        return Response.json({ error: "Unknown action." }, { status: 400 });
    }

    if (admin.lane !== "legacy") await recordHqOutcome(admin.id, action + ":completed", String(action === "hide" || action === "unhide" ? listingId : action === "dismiss" ? reportId : target));
    return Response.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error) ?? postLimitResponse(error) ?? Response.json(
      { error: "Couldn't do that." }, { status: 500 },
    );
  }
}
