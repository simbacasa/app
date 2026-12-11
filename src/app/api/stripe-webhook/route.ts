import { after } from "next/server";
import { sendMembershipMail } from "@/lib/membership-mail";
import { recordPayment, verifyWebhook } from "@/lib/stripe-membership";

import { processRenewalEvent } from "@/lib/membership-renewal";

export async function POST(request: Request) {
  const event = await verifyWebhook(await request.text(), request.headers.get("stripe-signature"));
  if (!event) return new Response("Bad signature", { status: 400 });
  if (event.livemode) return new Response("Test mode only", { status: 400 });
  if (["checkout.session.completed", "checkout.session.async_payment_succeeded", "invoice.paid", "invoice.payment_failed",
    "customer.subscription.updated", "customer.subscription.deleted"].includes(event.type)) {
    const userId = await processRenewalEvent(event);
    if (userId) after(() => sendMembershipMail(new Date(), userId));
  }
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    await recordPayment(event.data.object);
  }
  return Response.json({ received: true });
}
