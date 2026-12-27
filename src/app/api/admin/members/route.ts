import { after } from "next/server";
import { deleteAccount } from "@/lib/account-deletion";
import { syncListingPost, syncSearchPost } from "@/lib/bot";
import { syncGroupAccess } from "@/lib/group-access";
import { removeMember, syncSuspendedRenewal } from "@/lib/member-removal";
import { sendMembershipMail } from "@/lib/membership-mail";
import { changeMemberInvitationAccess, changeMemberSuspension } from "@/lib/hq-member-management";
import { changeRetainedSafetyFlag, HqMemberError, removeMemberSafetyFlag, saveMemberSafetyFlag } from "@/lib/hq-member-safety";
import { canRetainSafetyReason, isSafetyReason } from "@/lib/hq-safety-policy";
import { sendModerationNews } from "@/lib/moderation-news";
import { recordHqOutcome, requireHqWrite } from "@/lib/hq-session";
import { authErrorResponse } from "@/lib/session";
import { telegramSignUpsEnabled } from "@/lib/telegram-sign-ups";

export async function POST(request: Request) {
  try {
    const { action, target, reason, category, notes } = await request.json() as Record<string, unknown>;
    if (typeof action !== "string" || typeof target !== "string" || !target || target.length > 200) {
      return Response.json({ error: "Choose an action and member record." }, { status: 400 });
    }
    if (action === "delete-telegram-sign-up") {
      if (!telegramSignUpsEnabled()) return Response.json({ error: "Unknown member action." }, { status: 400 });
      const owner = await requireHqWrite(true);
      const report = await deleteAccount(target, { actor: owner.id, reason: "Staging sign-up deleted" });
      if (!report.deleted) throw new HqMemberError("This account is already gone. Refresh the list.", 404);
      return Response.json({ ok: true, stillQueued: report.stillQueued, removeFromGroupByHand: report.removeFromGroupByHand });
    }
    const admin = await requireHqWrite(true);
    const explanation = typeof reason === "string" ? reason.trim() : "";
    const context = typeof notes === "string" ? notes.trim() : "";
    const safety = isSafetyReason(category) ? { reason: category, context: [explanation, context].filter(Boolean).join("\n") } : null;
    const retained = action === "correct-retained-flag" || action === "remove-retained-flag";
    const safetyWrite = ["flag", "correct-retained-flag", "delete-and-flag"].includes(action);
    if ((!explanation && action !== "suspend") || explanation.length > 500 || context.length > 500 || (safetyWrite && (!safety || !safety.context || safety.context.length > 500)) ||
      (retained && !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(target))) {
      return Response.json({ error: "Give a reason and check the safety details." }, { status: 400 });
    }

    switch (action) {
      case "enable-invitations":
      case "disable-invitations":
        await changeMemberInvitationAccess(target, admin.id, !action.startsWith("enable"), explanation);
        break;
      case "suspend":
      case "restore": {
        const { posts, eventId } = await changeMemberSuspension(target, admin.id, action === "suspend", action === "suspend" ? [explanation, context].filter(Boolean).join("\n") || null : explanation);
        after(async () => {
          await syncGroupAccess(target, admin.id);
          const delivered = await sendModerationNews(target, `member-moderation:${eventId}`, action === "suspend"
            ? { kind: "suspended", explanation } : { kind: "accountRestored", posts: posts.length });
          await recordHqOutcome(admin.id, delivered ? "member-moderation-notice:sent" : "member-moderation-notice:needs-review", target);
          for (const post of posts) await (post.kind === "offer" ? syncListingPost(post.id) : syncSearchPost(post.id));
          await syncSuspendedRenewal(target);
        });
        break;
      }
      case "remove": {
        const { posts } = await removeMember(target, admin.id, explanation, context || null);
        after(async () => {
          await syncGroupAccess(target, admin.id);
          await sendMembershipMail(new Date(), target).catch(() => undefined);
          for (const post of posts) await (post.kind === "offer" ? syncListingPost(post.id) : syncSearchPost(post.id));
        });
        break;
      }
      case "delete":
      case "delete-and-flag": {
        const report = await deleteAccount(target, action === "delete" ? { actor: admin.id, reason: explanation }
          : { actor: admin.id, retention: { reason: safety!.reason, context: explanation } });
        if (!report.deleted) throw new HqMemberError("Member not found.", 404);
        return Response.json({ ok: true, removeFromGroupByHand: report.removeFromGroupByHand });
      }
      case "flag":
        await saveMemberSafetyFlag(target, admin.id, safety!);
        break;
      case "remove-flag":
        await removeMemberSafetyFlag(target, admin.id);
        break;
      case "correct-retained-flag":
        if (!canRetainSafetyReason(safety!.reason)) throw new HqMemberError("Use removal when the reason no longer qualifies for retention.");
        await changeRetainedSafetyFlag(target, admin.id, { reason: safety!.reason, context: explanation });
        break;
      case "remove-retained-flag":
        await changeRetainedSafetyFlag(target, admin.id);
        break;
      default:
        return Response.json({ error: "Unknown member action." }, { status: 400 });
    }
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof HqMemberError) return Response.json({ error: error.message }, { status: error.status });
    const auth = authErrorResponse(error);
    if (auth?.status === 403) return Response.json({ error: "HQ owner access is required for this action." }, { status: 403 });
    return auth ?? Response.json({ error: "The member action could not be completed." }, { status: 500 });
  }
}
