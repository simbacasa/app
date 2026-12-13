import { requireHqWrite, recordHqAudit, recordHqOutcome } from "@/lib/hq-session";
import { authErrorResponse } from "@/lib/session";
import { administerMembershipException } from "@/lib/membership-admin";

export async function POST(request: Request) {
  try {
    const admin = await requireHqWrite(true);
    const data = await request.json().catch(() => null);
    if (typeof data?.userId !== "string" || typeof data?.reason !== "string") {
      return Response.json({ error: "Select a member and give a reason." }, { status: 400 });
    }
    const exception = data.kind === "grant" && typeof data.endsAt === "string"
      ? { kind: "grant" as const, endsAt: new Date(data.endsAt) }
      : data.kind === "revoke" && Number.isInteger(data.paymentId)
        ? { kind: "revoke" as const, paymentId: data.paymentId } : null;
    if (!exception) return Response.json({ error: "Check the exception details." }, { status: 409 });
    const action = "membership-" + exception.kind;
    if (admin.lane !== "legacy") await recordHqAudit(admin.id, action + ":requested", data.userId, data.reason.trim().slice(0, 500));
    if (!await administerMembershipException(admin.id, data.userId, data.reason, exception)) {
      return Response.json({ error: "Check the exception details." }, { status: 409 });
    }
    if (admin.lane !== "legacy") await recordHqOutcome(admin.id, action + ":completed", data.userId);
    return Response.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "Couldn’t save the exception." }, { status: 500 });
  }
}
