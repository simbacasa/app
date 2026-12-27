import { syncGroupAccess } from "@/lib/group-access";
import { changeMemberSuspension } from "@/lib/hq-member-management";
import { removedMatches, syncSuspendedRenewal } from "@/lib/member-removal";
import { HqMemberError } from "@/lib/hq-member-safety";
import { requestApplicationInformation } from "@/lib/application-followup";
import { requireHqWrite, hqCanWrite, recordHqAudit, recordHqOutcome, requireHqIdentityAccess } from "@/lib/hq-session";
import { postLimitResponse } from "@/lib/post-limits";
import { moderatePost, PostModerationError } from "@/lib/post-moderation";
import { isHidingReason } from "@/lib/post-moderation-policy";
import { sendModerationNews } from "@/lib/moderation-news";
import { and, eq } from "drizzle-orm";
import { after } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { reports, housingRequests, listings, users } from "@/db/schema";
import { authErrorResponse } from "@/lib/session";
import { reviewJoinRequest } from "@/lib/invites";
import { approveCheckedApplication, reviewIdCheck } from "@/lib/id-check";
import { captureIdentityCode, identityCodeOwners, identityCodesEnabled, saveReviewedIdentity } from "@/lib/identity-code";
import { markFeedbackHandled } from "@/lib/stay-feedback";
import { onApplicationFollowup, onMemberApproved, onMemberRejected, onIdChecked, syncListingPost, syncSearchPost } from "@/lib/bot";

const idIdentity = z.object({ firstName: z.string().trim().max(200), lastName: z.string().trim().max(200), birthDate: z.string().max(10) });

export async function POST(request: Request) {
  try {
    const admin = await requireHqWrite();
    const { action, reportId, listingId, hostId, userId, feedbackId, reason, question, postKind, reasonCode, notes, memberExplanation, identity } = (await request.json()) as {
      action?: string; reportId?: number; listingId?: number; hostId?: string; userId?: string;
      feedbackId?: number; reason?: unknown; question?: unknown; postKind?: unknown; reasonCode?: unknown; notes?: unknown; memberExplanation?: unknown; identity?: unknown;
    };

    const reviewActions = ["request-application-info", "approve", "reject", "verify-id", "reject-id", "approve-and-welcome", "save-id-name"];
    const ownerActions = ["dismiss", "resolve-report", "hide", "unhide", "ban", "feedback-handled", "restore-member"];
    if (!action || ![...reviewActions, ...ownerActions].includes(action)) return Response.json({ error: "Unknown action." }, { status: 400 });
    if (ownerActions.includes(action) && admin.role !== "owner") return Response.json({ error: "HQ owner access required." }, { status: 403 });
    if (action !== "dismiss" && action !== "resolve-report" && action !== "feedback-handled" && !hqCanWrite(admin)) {
      return Response.json({ error: "Verify again before making this change." }, { status: 403 });
    }
    if (["verify-id", "reject-id", "approve-and-welcome", "save-id-name"].includes(action)) requireHqIdentityAccess(admin);
    if (action === "hide" || action === "unhide") {
      if (!listingId || !Number.isInteger(listingId) || listingId < 1 || listingId > 2_147_483_647 ||
          (postKind !== undefined && postKind !== "offer" && postKind !== "search")) {
        return Response.json({ error: "Choose an offer or search." }, { status: 400 });
      }
      const kind = postKind === "search" ? "search" : "offer";
      const explanation = typeof reason === "string" ? reason.trim() : "";
      const internalNotes = typeof notes === "string" ? notes.trim() : "";
      if (explanation.length > 500 || internalNotes.length > 1000 ||
          (action === "hide" ? !isHidingReason(reasonCode) || (reasonCode === "other" && !explanation) : !explanation)) {
        return Response.json({ error: "Choose a reason and add an explanation where required." }, { status: 400 });
      }
      if (reportId !== undefined && (!Number.isInteger(reportId) || reportId < 1 || reportId > 2_147_483_647)) {
        return Response.json({ error: "Choose an open report." }, { status: 400 });
      }
      const result = await moderatePost({ kind, id: listingId, actorId: admin.id, action: action === "hide" ? "hide" : "restore",
        reason: typeof reasonCode === "string" && action === "hide" ? reasonCode : explanation,
        notes: [action === "hide" && explanation, internalNotes].filter(Boolean).join("\n") || undefined, reportId });
      after(async () => {
        await sendModerationNews(result.ownerId, `post-moderation:${result.eventId}`, action === "hide"
          ? { kind: "postHidden", post: kind, title: result.title, reason: String(reasonCode), explanation }
          : { kind: "postRestored", post: kind, id: listingId, title: result.title, online: result.online });
        await (kind === "offer" ? syncListingPost(listingId) : syncSearchPost(listingId));
      });
      return Response.json({ ok: true });
    }
    const target = userId ?? hostId ?? listingId ?? reportId ?? feedbackId;
    if (typeof target !== "string" && !Number.isInteger(target)) return Response.json({ error: "Choose a record." }, { status: 400 });
    const approving = action === "approve" || action === "approve-and-welcome" || action === "verify-id" || action === "save-id-name";
    const auditReason = approving || typeof reason !== "string" ? null : reason.trim();
    if (!approving && (!auditReason || auditReason.length > 500)) return Response.json({ error: "Give a reason of up to 500 characters." }, { status: 400 });
    const publicExplanation = typeof memberExplanation === "string" ? memberExplanation.trim() : "";
    if (action === "ban" && (!Number.isInteger(reportId) || !reportId || reportId < 1 || !publicExplanation || publicExplanation.length > 500)) {
      return Response.json({ error: "Choose an open report and add an explanation for the member." }, { status: 400 });
    }
    const auditTarget = action === "dismiss" || action === "resolve-report" ? reportId : target;
    await recordHqAudit(admin.id, action + ":requested", String(auditTarget), auditReason);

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
      case "resolve-report": {
        if (!reportId || !Number.isInteger(reportId)) return Response.json({ error: "Choose an open report." }, { status: 400 });
        const [resolved] = await db.update(reports)
          .set({ status: action === "dismiss" ? "dismissed" : "actioned", resolvedAt: now })
          .where(and(eq(reports.id, reportId), eq(reports.status, "open"))).returning({ id: reports.id });
        if (!resolved) return Response.json({ error: "This report has already been handled or is unavailable." }, { status: 409 });
        break;
      }

      case "ban":
      case "restore-member": {
        if (!hostId) return Response.json({ error: "Choose a member." }, { status: 400 });
        const { posts, eventId } = await changeMemberSuspension(hostId, admin.id, action === "ban", auditReason!, reportId);
        after(async () => {
          await syncGroupAccess(hostId, admin.id);
          const delivered = await sendModerationNews(hostId, `member-moderation:${eventId}`, action === "ban"
            ? { kind: "suspended", explanation: publicExplanation } : { kind: "accountRestored", posts: posts.length });
          await recordHqOutcome(admin.id, delivered ? "member-moderation-notice:sent" : "member-moderation-notice:needs-review", hostId);
          for (const post of posts) await (post.kind === "offer" ? syncListingPost(post.id) : syncSearchPost(post.id));
          await syncSuspendedRenewal(hostId);
        });
        break;
      }

      // The name and birth date become a protected code here and are never stored or logged.
      case "save-id-name": {
        const typed = idIdentity.safeParse(identity);
        if (!userId || !typed.success || !(await saveReviewedIdentity(userId, typed.data))) {
          return Response.json({ error: "Check the name and birth date. The ID check also has to be open." }, { status: 400 });
        }
        break;
      }

      case "approve":
      case "reject":
        // The last chance to read the ID, because approving deletes it at the provider.
        if (action === "approve" && userId && await captureIdentityCode(userId)
          && (await removedMatches([userId])).get(userId)?.some(found => found.match !== "name")) {
          return Response.json({ error: "The ID resembles a member we removed. Refresh the page and look at the note first." }, { status: 409 });
        }
        if (!userId || !((action === "approve" && await approveCheckedApplication(userId, admin.id))
          || await reviewJoinRequest(userId, action === "approve" ? "member" : "rejected", admin.id))) {
          if (action === "approve" && userId) {
            const [person] = await db.select({
              status: users.memberStatus,
              identityRequired: users.communityActivationRequired,
              invitedById: users.invitedById,
            }).from(users).where(eq(users.id, userId));
            if (person?.status === "pending" && (person.identityRequired || person.invitedById)) {
              return Response.json({ error: "This application can't be approved yet. The identity check has to pass first, and any question you asked needs an answer." }, { status: 409 });
            }
          }
          return Response.json({ error: "This application is no longer available for that decision. Refresh the review queue and try again." }, { status: 409 });
        }
        after(() => action === "approve" ? onMemberApproved(userId) : onMemberRejected(userId));
        break;

      case "verify-id":
      case "approve-and-welcome":
      case "reject-id": {
        const decision = action === "reject-id" ? "rejected" : "verified";
        if (decision === "verified" && userId && identityCodesEnabled() && !(await identityCodeOwners([userId])).size) {
          return Response.json({ error: "Save the name and birth date on the ID first." }, { status: 409 });
        }
        if (!userId || !(await reviewIdCheck(userId, decision, admin.id,
          action === "approve-and-welcome" ? "pending" : action === "verify-id" ? "member" : undefined, admin.lane === "local"))) {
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

    await recordHqOutcome(admin.id, action + ":completed", String(auditTarget));
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof PostModerationError || error instanceof HqMemberError) return Response.json({ error: error.message }, { status: error.status });
    return authErrorResponse(error) ?? postLimitResponse(error) ?? Response.json(
      { error: "Couldn't do that." }, { status: 500 },
    );
  }
}
