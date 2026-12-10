import { recordPayment, verifyWebhook } from "@/lib/stripe-membership";

/**
 * Stripe tells us about payments here (endpoint set up by Boris in the Stripe
 * dashboard). Events: checkout.session.completed, and
 * checkout.session.async_payment_succeeded for payment methods that confirm
 * later. Everything else is acknowledged and ignored.
 */
export async function POST(request: Request) {
  const event = await verifyWebhook(await request.text(), request.headers.get("stripe-signature"));
  if (!event) return new Response("Bad signature", { status: 400 });
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    await recordPayment(event.data.object);
  }
  return Response.json({ received: true });
}
