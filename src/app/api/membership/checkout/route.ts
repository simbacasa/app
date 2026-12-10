import { amountToCents, isStripeConfigured, MIN_EUROS, startCheckout } from "@/lib/stripe-membership";
import { authErrorResponse, requireUser } from "@/lib/session";

/** Start paying for a year of membership: returns the Stripe Checkout URL. */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    if (!isStripeConfigured()) return Response.json({ error: "Payments aren’t open yet." }, { status: 503 });
    const body = (await request.json().catch(() => ({}))) as { amount?: unknown };
    const cents = amountToCents(body.amount);
    if (cents === null) return Response.json({ error: `The minimum is €${MIN_EUROS} a year.` }, { status: 400 });
    return Response.json({ url: await startCheckout(user.id, cents) });
  } catch (error) {
    const auth = authErrorResponse(error);
    if (auth) return auth;
    console.error("[membership] checkout failed", error);
    return Response.json({ error: "Couldn’t open the payment page. Try again in a moment." }, { status: 502 });
  }
}
