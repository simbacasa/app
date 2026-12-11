import { onboardingReady } from "@/lib/onboarding-progress";
import { monthlyContributionCents } from "@/lib/membership-contribution";
import { BillingConflict, startRenewalCheckout } from "@/lib/membership-renewal";
import { membershipTestInbox, renewalTestEnabled } from "@/lib/membership-contract";
import { authErrorResponse, requireUser } from "@/lib/session";

/** Start a monthly membership checkout. */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    if (!renewalTestEnabled()) return Response.json({ code: "unavailable" }, { status: 503 });
    const body = (await request.json().catch(() => ({}))) as { amount?: unknown; email?: unknown; locale?: unknown; consent?: unknown };
    const cents = monthlyContributionCents(body?.amount);
    if (cents === null) return Response.json({ code: "amountError" }, { status: 400 });
    if (!onboardingReady(user)) return Response.json({ code: "joinRequired" }, { status: 403 });
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.endsWith(".invalid")) {
      return Response.json({ code: "email" }, { status: 400 });
    }
    if (!membershipTestInbox(email)) return Response.json({ code: "testEmail" }, { status: 400 });
    return Response.json({
      url: await startRenewalCheckout(user.id, cents, email, body.locale === "de" ? "de" : "en", body.consent),
    });
  } catch (error) {
    if (error instanceof BillingConflict) return Response.json({ code: error.message }, { status: 409 });
    const auth = authErrorResponse(error);
    if (auth) return auth;
    console.error("[membership] checkout failed", error);
    return Response.json({ error: "Couldn’t open the payment page. Try again in a moment." }, { status: 502 });
  }
}
