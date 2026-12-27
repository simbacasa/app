import { dispatchMembershipNotices } from "@/lib/telegram-membership";
import { JOINING_PURPOSE, recordJoiningPayment } from "@/lib/community-joining";
import { onCommunityActivated } from "@/lib/bot";
import { after } from "next/server";
import { sendMembershipMail } from "@/lib/membership-mail";
import { recordPayment, verifyWebhook } from "@/lib/stripe-membership";

import { endMembershipAfterReturnedPayment } from "@/lib/membership-returned-payment";
import { processRenewalEvent, syncBillingEmail } from "@/lib/membership-renewal";

export async function POST(request: Request) {
  const event = await verifyWebhook(await request.text(), request.headers.get("stripe-signature"));
  if (!event) return new Response("Bad signature", { status: 400 });
  if ((event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded")
    && event.data.object.metadata?.purpose === JOINING_PURPOSE) {
    const member = await recordJoiningPayment(event.data.object, new Date(event.created * 1000));
    if (member) after(() => onCommunityActivated(member));
    const payer = event.data.object.client_reference_id;
    if (payer) after(() => sendMembershipMail(new Date(), payer));
    return Response.json({ received: true });
  }
  // Stripe can finish the invoice after the checkout. The receipt waits for it.
  if (event.type === "invoice.paid" && event.data.object.metadata?.purpose === JOINING_PURPOSE) {
    const payer = event.data.object.metadata.userId;
    if (payer) after(() => sendMembershipMail(new Date(), payer));
    return Response.json({ received: true });
  }
  if (event.type === "customer.updated") {
    const customerId = event.data.object.id;
    const userId = await syncBillingEmail(customerId);
    if (userId) after(async () => {
      await dispatchMembershipNotices(userId);
      await sendMembershipMail(new Date(), userId);
    });
  }
  if (["checkout.session.completed", "checkout.session.async_payment_succeeded", "invoice.paid", "invoice.payment_failed", "invoice.payment_action_required",
    "customer.subscription.updated", "customer.subscription.deleted"].includes(event.type)) {
    const userId = await processRenewalEvent(event);
    if (userId) after(async () => {
      await dispatchMembershipNotices(userId);
      await sendMembershipMail(new Date(), userId);
    });
  }
  if (event.type === "charge.dispute.created" || event.type === "charge.dispute.funds_withdrawn") {
    const userId = await endMembershipAfterReturnedPayment(event.data.object);
    if (userId) after(() => sendMembershipMail(new Date(), userId));
  }
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    await recordPayment(event.data.object);
  }
  return Response.json({ received: true });
}
