import { siteUrl } from "@/lib/bot";
import { membershipPaymentsEnabled } from "@/lib/membership-contract";
import { renewalHostedInvoice } from "@/lib/membership-recovery";
import { billingFor } from "@/lib/membership-renewal";
import { authErrorResponse, requireUser } from "@/lib/session";
import { stripe } from "@/lib/stripe-membership";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
  const query = new URL(request.url).searchParams;
  const locale = query.get("lang") === "de" ? "de" : "en";
  const settings = () => new Response(null, { status: 303, headers: {
    ...headers, Location: siteUrl(`/profile/membership?lang=${locale}`),
  } });
  try {
    const user = await requireUser();
    const invoiceId = query.get("invoice");
    if (!membershipPaymentsEnabled() || !invoiceId || !/^in_[A-Za-z0-9_]+$/.test(invoiceId)) return settings();
    const billing = await billingFor(user.id);
    if (invoiceId !== billing?.failedInvoiceId || !billing.customerId || !billing.subscriptionId
      || !["past_due", "unpaid"].includes(billing.status)) return settings();
    const invoice = await stripe().invoices.retrieve(invoiceId);
    const url = renewalHostedInvoice(invoice, { invoiceId, customerId: billing.customerId, subscriptionId: billing.subscriptionId });
    return url ? new Response(null, { status: 303, headers: { ...headers, Location: url } }) : settings();
  } catch (error) {
    return authErrorResponse(error) ?? settings();
  }
}
