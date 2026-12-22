import { publishingJourney } from "@/lib/telegram-membership";
import { onboardingReady } from "@/lib/onboarding-progress";
import { recurringContributionCents } from "@/lib/membership-contribution";
import { BillingConflict, startRenewalCheckout } from "@/lib/membership-renewal";
import { membershipPaymentsEnabled } from "@/lib/membership-contract";
import { authErrorResponse, requireUser } from "@/lib/session";

/** Start a recurring membership checkout in test mode. */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    if (!membershipPaymentsEnabled()) return Response.json({ code: "unavailable" }, { status: 503 });
    const body = ((await request.json().catch(() => null)) ?? {}) as { amount?: unknown; locale?: unknown; consent?: unknown; interval?: unknown; journey?: unknown; option?: unknown };
    const interval = body.interval ?? "year";
    if (interval !== "year") return Response.json({ code: "amountError" }, { status: 400 });
    const cents = recurringContributionCents(body.amount, interval, body.option);
    if (cents === null) return Response.json({ code: "amountError" }, { status: 400 });
    if (!onboardingReady(user)) return Response.json({ code: "joinRequired" }, { status: 403 });
    return Response.json({
      url: await startRenewalCheckout(user.id, cents, body.locale === "de" ? "de" : "en", body.consent, interval, publishingJourney(body.journey), body.option),
    });
  } catch (error) {
    if (error instanceof BillingConflict) return Response.json({ code: error.message }, { status: 409 });
    const auth = authErrorResponse(error);
    if (auth) return auth;
    console.error("[membership] checkout failed", error);
    return Response.json({ error: "Couldn’t open the payment page. Try again in a moment." }, { status: 502 });
  }
}
