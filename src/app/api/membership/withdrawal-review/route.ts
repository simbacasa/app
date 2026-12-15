import { requireHqWrite, recordHqAudit, recordHqOutcome } from "@/lib/hq-session";
import { after } from "next/server";
import { authErrorResponse } from "@/lib/session";
import { sendMembershipMail } from "@/lib/membership-mail";
import { approveWithdrawal } from "@/lib/membership-withdrawal";
import { syncListingPost, syncSearchPost } from "@/lib/bot";

export async function POST(request: Request) {
  try {
    const user = await requireHqWrite(true);
    const data = await request.json().catch(() => null);
    if (typeof data?.id !== "string" || !/^[a-f0-9]{24}$/.test(data.id)) return new Response(null, { status: 400 });
    if (user.lane !== "legacy") await recordHqAudit(user.id, "withdrawal-review:requested", data.id);
    const result = await approveWithdrawal(data.id, user.id);
    if (!result) return Response.json({ error: "Match this declaration to a paid test contract first." }, { status: 409 });
    after(async () => {
      for (const id of result.offerIds) await syncListingPost(id);
      for (const id of result.searchIds) await syncSearchPost(id);
      await sendMembershipMail(new Date(), result.userId);
    });
    if (user.lane !== "legacy") await recordHqOutcome(user.id, "withdrawal-review:completed", data.id);
    return Response.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "The test withdrawal needs review. No automatic retry is scheduled." }, { status: 502 });
  }
}
