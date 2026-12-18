import { getDb } from "@/db";
import { communityJoiningPayments, membershipBilling, membershipBillingEvents, publishingMemberships, users } from "@/db/schema";
import { eq, isNotNull, sql } from "drizzle-orm";
import type Stripe from "stripe";
import { hasInvoiceReference, stripe } from "./stripe-membership";
import { renderMembershipInvoice, stripeInvoiceLink } from "./membership-invoice-pdf";

export const invoiceHeaders = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

export function invoiceModeAvailable() {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  const live = process.env.APP_ENV !== "staging" && process.env.VERCEL_ENV !== "preview"
    && (process.env.APP_ENV === "production" || process.env.VERCEL_ENV === "production");
  return live ? /^(sk|rk)_live_/.test(key) : /^(sk|rk)_test_/.test(key);
}

function sameMode(invoice: Stripe.Invoice) {
  return invoiceModeAvailable() && invoice.livemode === /^(sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY ?? "");
}

export function hasDownloadableInvoice(reference: string | null) {
  return invoiceModeAvailable() && (hasInvoiceReference(reference) || (
    /^(sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY ?? "") && /^cs_live_[A-Za-z0-9_]+$/.test(reference ?? "")
  ));
}

export async function invoiceForPayment(userId: string, reference: string) {
  if (!invoiceModeAvailable()) return null;
  const renewal = reference.startsWith("renewal:") && hasInvoiceReference(reference);
  const invoiceId = renewal ? reference.split(":")[2] : await checkoutInvoice(userId, reference);
  if (!invoiceId) return null;
  const invoice = await stripe().invoices.retrieve(invoiceId);
  return sameMode(invoice) ? invoice : null;
}

async function checkoutInvoice(userId: string, reference: string) {
  const live = /^(sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY ?? "");
  if (!(live ? /^cs_live_[A-Za-z0-9_]+$/ : /^cs_test_[A-Za-z0-9_]+$/).test(reference)) return null;
  const session = await stripe().checkout.sessions.retrieve(reference);
  if (session.livemode !== live || session.client_reference_id !== userId) return null;
  return typeof session.invoice === "string" ? session.invoice : session.invoice?.id;
}

export async function invoicePdf(invoice: Stripe.Invoice) {
  const [lines, credits, expanded] = await Promise.all([
    stripe().invoices.listLineItems(invoice.id, { limit: 100 }).autoPagingToArray({ limit: 1001 }),
    stripe().creditNotes.list({ invoice: invoice.id, limit: 100 }).autoPagingToArray({ limit: 1001 }),
    invoice.account_tax_ids?.some(tax => typeof tax === "string")
      ? stripe().invoices.retrieve(invoice.id, { expand: ["account_tax_ids"] }) : invoice,
  ]);
  if (lines.length > 1000 || credits.length > 1000) throw new Error("Invoice exceeds representation limits");
  return renderMembershipInvoice(expanded, lines, credits);
}

export const invoiceFilename = (invoice: Stripe.Invoice) =>
  `SimbaCasa-${invoice.livemode ? "" : "sandbox-"}invoice-${(invoice.number ?? invoice.id).replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;

export async function invoiceDownload(invoice: Stripe.Invoice, original = false) {
  if (original) {
    const url = stripeInvoiceLink(invoice.hosted_invoice_url) ?? stripeInvoiceLink(invoice.invoice_pdf);
    return url ? new Response(null, { status: 303, headers: { ...invoiceHeaders, Location: url } }) :
      new Response("No original invoice link is available.", { status: 404, headers: invoiceHeaders });
  }
  return new Response(new Uint8Array(await invoicePdf(invoice)), { headers: {
    ...invoiceHeaders, "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${invoiceFilename(invoice)}"`,
  } });
}

export async function invoiceOwners() {
  const db = getDb();
  const [customers, payments, options, joining] = await Promise.all([
    db.select({ customer: membershipBilling.customerId, id: users.id, name: users.name })
      .from(membershipBilling).innerJoin(users, eq(users.id, membershipBilling.userId)).where(isNotNull(membershipBilling.customerId)),
    db.select({ reference: publishingMemberships.externalRef, id: users.id, name: users.name })
      .from(publishingMemberships).innerJoin(users, eq(users.id, publishingMemberships.userId)).where(isNotNull(publishingMemberships.externalRef)),
    db.select({ key: membershipBillingEvents.key, option: sql<string>`${membershipBillingEvents.details}->>'option'` })
      .from(membershipBillingEvents).where(sql`${membershipBillingEvents.kind} in ('annual-first-payment', 'annual-renewal')`),
    db.select({ reference: communityJoiningPayments.checkoutId, id: users.id, name: users.name })
      .from(communityJoiningPayments).innerJoin(users, eq(users.id, communityJoiningPayments.userId)),
  ]);
  const byCustomer = new Map(customers.map(owner => [owner.customer, owner]));
  const byInvoice = new Map<string, { id: string; name: string | null }>();
  for (const payment of payments) {
    if (payment.reference?.startsWith("renewal:")) byInvoice.set(payment.reference.split(":")[2], payment);
  }
  const checkoutPayments = [...payments, ...joining].filter(payment => payment.reference?.startsWith("cs_"));
  for (let index = 0; index < checkoutPayments.length; index += 8) {
    await Promise.all(checkoutPayments.slice(index, index + 8).map(async payment => {
      if (!payment.reference) return;
      try {
        const id = await checkoutInvoice(payment.id, payment.reference);
        if (id) byInvoice.set(id, payment);
      } catch (error) {
        if ((error as { code?: string }).code !== "resource_missing") throw error;
      }
    }));
  }
  const byOption = new Map(options.map(record => [record.key.replace("annual-payment:", ""), record.option]));
  return (invoice: Stripe.Invoice) => {
    if (!sameMode(invoice)) return null;
    const customer = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
    const owner = byInvoice.get(invoice.id) ?? byCustomer.get(customer ?? null);
    const recordedOption = byOption.get(invoice.id) ?? invoice.parent?.subscription_details?.metadata?.membershipContributionOption;
    const option = recordedOption === "happy" || recordedOption === "mighty" || recordedOption === "custom" ? recordedOption : null;
    return owner ? { invoice, owner, option } : null;
  };
}
