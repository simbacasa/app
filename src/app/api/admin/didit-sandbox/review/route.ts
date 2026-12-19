import { diditSandboxConfig } from "@/lib/didit-sandbox";
import { requireHqFreshOwner, requireHqIdentityAccess } from "@/lib/hq-session";
import { recordSandboxIdentityReview } from "@/lib/identity-provider";
import { processDeletionCleanup } from "@/lib/account-deletion";
import { authErrorResponse } from "@/lib/session";

export async function POST(request: Request) {
  const config = diditSandboxConfig();
  if (!config) return new Response(null, { status: 404 });
  try {
    const admin = await requireHqFreshOwner();
    requireHqIdentityAccess(admin);
    const data = await request.formData();
    const userId = String(data.get("userId") ?? "");
    if (!config.testers.has(userId)) return new Response(null, { status: 404 });
    const result = await recordSandboxIdentityReview(userId, admin.id, String(data.get("reason") ?? ""));
    if (!result) return new Response("No sufficient sandbox evidence for this decision.", { status: 409 });
    if (result.task !== null) await processDeletionCleanup([result.task]);
    return new Response(null, { status: 303, headers: { Location: "/admin#applications" } });
  } catch (error) {
    return authErrorResponse(error) ?? new Response(null, { status: 500 });
  }
}
