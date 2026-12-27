import { allowStripeAfterDiditRefusal, diditIdentityAllowed } from "@/lib/identity-sandbox-routing";
import { applicationFormOrigin } from "@/lib/application-form-origin";
import { DiditSandboxCreateRefused, createSandboxHostedSession, diditProvider, diditConfig } from "@/lib/didit-sandbox";
import { startHostedIdentityAttempt } from "@/lib/identity-provider";
import { canSubmitIdentity } from "@/lib/onboarding-progress";
import { currentUser } from "@/lib/session";
import { reportError } from "@/lib/report-error";

export async function POST(request: Request) {
  const config = diditConfig();
  if (!config) return new Response(null, { status: 404 });
  const origin = applicationFormOrigin(request);
  if (!origin) return new Response(null, { status: 403 });
  const user = await currentUser();
  if (!user || !config.testers.has(user.id) || !canSubmitIdentity(user) || user.idCheckStatus === "submitted") {
    return new Response(null, { status: 403 });
  }
  const callback = new URL("/verify", origin);
  const input = await request.formData();
  if (input.get("lang") === "de") callback.searchParams.set("lang", "de");
  if (input.get("automatedMatching") !== "yes") return Response.redirect(callback, 303);
  try {
    const hosted = await startHostedIdentityAttempt(user.id, diditProvider, config.applicationId, key => createSandboxHostedSession(config, key, callback),
      (tx, current) => diditIdentityAllowed(tx, user.id, current));
    if (hosted) return new Response(null, { status: 303, headers: {
      Location: hosted.toString(), "Cache-Control": "no-store", "Referrer-Policy": "no-referrer",
    } });
  } catch (error) {
    if (error instanceof DiditSandboxCreateRefused) await allowStripeAfterDiditRefusal(user.id).catch(() => undefined);
    reportError(error, "Starting the ID check with Didit");
    callback.searchParams.set("sandbox", "unavailable");
  }
  return Response.redirect(callback, 303);
}
