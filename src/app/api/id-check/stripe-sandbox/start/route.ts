import { applicationFormOrigin } from "@/lib/application-form-origin";
import { startHostedIdentityAttempt } from "@/lib/identity-provider";
import { stripeIdentityAllowed, switchToStripe } from "@/lib/identity-sandbox-routing";
import { stripeIdentityProvider } from "@/lib/hosted-identity-policy";
import { stripeIdentitySandboxConfig, startStripeIdentity } from "@/lib/stripe-identity-sandbox";
import { canSubmitIdentity } from "@/lib/onboarding-progress";
import { currentUser } from "@/lib/session";
import { reportError } from "@/lib/report-error";

export async function POST(request: Request) {
  const config = stripeIdentitySandboxConfig();
  if (!config?.startEnabled) return new Response(null, { status: 404 });
  const origin = applicationFormOrigin(request);
  if (!origin) return new Response(null, { status: 403 });
  const user = await currentUser();
  if (!user || !config.testers.has(user.id) || !canSubmitIdentity(user) || user.idCheckStatus === "submitted") {
    return new Response(null, { status: 403 });
  }
  const input = await request.formData();
  const callback = new URL("/verify", origin);
  const back = new URL(callback);
  callback.searchParams.set("stripeReturn", "1");
  if (input.get("lang") === "de") back.searchParams.set("lang", "de");
  if (input.get("automatedMatching") !== "yes") return Response.redirect(back, 303);
  const switching = input.get("switch") === "yes";
  try {
    const hosted = await startHostedIdentityAttempt(user.id, stripeIdentityProvider, config.scope,
      (key, reuse) => startStripeIdentity(config, key, callback, reuse),
      (tx, current) => (switching ? switchToStripe : stripeIdentityAllowed)(tx, user.id, current));
    if (hosted) return new Response(null, { status: 303, headers: {
      Location: hosted.toString(), "Cache-Control": "no-store", "Referrer-Policy": "no-referrer",
      "Set-Cookie": `simbacasa-identity-lang=${input.get("lang") === "de" ? "de" : "en"}; Path=/verify; Max-Age=172800; HttpOnly; SameSite=Lax${callback.protocol === "https:" ? "; Secure" : ""}`,
    } });
  } catch (error) {
    reportError(error, "Starting the ID check with Stripe");
    back.searchParams.set("sandbox", "unavailable");
  }
  return Response.redirect(back, 303);
}
