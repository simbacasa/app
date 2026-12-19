import { z } from "zod";
import { requireHqFreshOwner, requireHqIdentityAccess } from "@/lib/hq-session";
import { hostedIdentityProviders, sandboxIdentityEnvironment } from "@/lib/hosted-identity-policy";
import { authoriseStripeFallback, requestSandboxManualReview, setSandboxProviderOrder } from "@/lib/identity-sandbox-routing";
import { authErrorResponse } from "@/lib/session";

const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("fallback"), userId: z.string().min(1).max(128), reason: z.enum(["technical", "unsupported-document"]), reviewed: z.literal("yes") }),
  z.object({ action: z.literal("manual"), userId: z.string().min(1).max(128) }),
  z.object({ action: z.literal("routing"), provider: z.enum(hostedIdentityProviders) }),
]);

export async function POST(request: Request) {
  if (!sandboxIdentityEnvironment()) return new Response(null, { status: 404 });
  try {
    const admin = await requireHqFreshOwner();
    requireHqIdentityAccess(admin);
    const parsed = input.safeParse(Object.fromEntries(await request.formData()));
    if (!parsed.success) return new Response("Invalid identity action.", { status: 400 });
    const data = parsed.data;
    const saved = data.action === "fallback" ? await authoriseStripeFallback(data.userId, admin.id, data.reason)
      : data.action === "manual" ? await requestSandboxManualReview(data.userId, admin.id)
      : await setSandboxProviderOrder(admin.id, data.provider);
    return saved ? new Response(null, { status: 303, headers: { Location: "/admin#applications" } })
      : new Response("This action is unavailable for the current verification state.", { status: 409 });
  } catch (error) {
    return authErrorResponse(error) ?? new Response(null, { status: 500 });
  }
}
