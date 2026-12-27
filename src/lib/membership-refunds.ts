import type Stripe from "stripe";
import { and, eq, gt, like, lt } from "drizzle-orm";
import { membershipBillingEvents, publishingMemberships } from "@/db/schema";
import { membershipPaymentsEnabled, unusedContribution, type MembershipLocale } from "./membership-contract";
import { queueRefundEmail } from "./membership-contract-email";
import { stripe } from "./stripe-membership";
import type { Executor } from "./post-limits";
import type { CreditNoteFile } from "./transactional-email/render";

export async function refundAnnualInvoice(invoiceId: string, cents: number, key: string, full = false) {
  if (!membershipPaymentsEnabled() || !/^in_[A-Za-z0-9_]+$/.test(invoiceId)) throw new Error("Refund is unavailable");
  if (cents <= 0) return null;
  const invoice = await stripe().invoices.retrieve(invoiceId);
  if (invoice.status !== "paid" || invoice.currency !== "eur" || cents > invoice.amount_paid) {
    throw new Error("Unexpected invoice for membership refund");
  }
  const payments = await stripe().invoicePayments.list({ invoice: invoiceId, status: "paid", limit: 2 });
  const payment = payments.data[0]?.payment;
  const intent = payment?.payment_intent;
  const charge = payment?.charge;
  const target = intent ? { payment_intent: typeof intent === "string" ? intent : intent.id }
    : charge ? { charge: typeof charge === "string" ? charge : charge.id } : null;
  if (!target || payments.data.length !== 1) throw new Error("Refund requires a single supported Stripe payment");
  // Ask Stripe about the credit note first, so a refund it can't document fails before any money moves.
  const refund = await refundTestPayment(target, cents, key, full, async (amount) => {
    await creditFor(invoice, amount, { refund_amount: amount });
  });
  return refund && { ...refund, creditNote: await documentInvoiceRefund(invoiceId, refund) };
}

/**
 * What a credit note for this amount has to say. Our prices include VAT, and Stripe reads a line amount
 * the way the invoice was priced, so it's the amount with VAT. Stripe's preview has to agree to the cent.
 */
async function creditFor(
  invoice: Stripe.Invoice, amount: number, allocation: Pick<Stripe.CreditNotePreviewParams, "refund_amount" | "refunds">,
): Promise<Pick<Stripe.CreditNoteCreateParams, "amount" | "lines">> {
  if (!invoice.total_taxes?.some((tax) => tax.amount > 0)) return { amount };
  const line = invoice.lines?.data[0];
  if (!line || invoice.lines.data.length !== 1 || invoice.lines.has_more) {
    throw new Error("The original taxed invoice requires manual credit note review");
  }
  const lines: Stripe.CreditNoteCreateParams.Line[] = [{
    type: "invoice_line_item",
    invoice_line_item: line.id,
    ...(invoice.total === amount && line.quantity ? { quantity: line.quantity } : { amount }),
  }];
  const preview = await stripe().creditNotes.preview({ invoice: invoice.id, lines, ...allocation });
  // A few cents can round to no VAT at all.
  const taxExpected = Math.round(amount * (invoice.total - (invoice.total_excluding_tax ?? invoice.total)) / invoice.total) > 0;
  if (preview.total !== amount || (taxExpected && !preview.total_taxes?.some((tax) => tax.amount > 0))) {
    throw new Error("Stripe credit note totals require manual review");
  }
  return { lines };
}

const creditNoteFile = (note?: Stripe.CreditNote): CreditNoteFile | undefined => note?.pdf ? { number: note.number, pdf: note.pdf } : undefined;

/**
 * Stripe's own credit note email shows the company name, so our refund email carries the document instead.
 * That one only goes out once the refund has succeeded. Until then Stripe's email stays on.
 */
export async function documentInvoiceRefund(invoiceId: string, refund: { id: string; amount: number; status: string | null }) {
  if (!membershipPaymentsEnabled() || !/^in_[A-Za-z0-9_]+$/.test(invoiceId)) throw new Error("Credit note is unavailable");
  for await (const note of stripe().creditNotes.list({ invoice: invoiceId, limit: 50 })) {
    if (note.status === "issued" && note.metadata?.simbacasa_refund === refund.id) return creditNoteFile(note);
  }
  const invoice = await stripe().invoices.retrieve(invoiceId);
  if (invoice.status !== "paid") throw new Error("Unexpected invoice for credit note");
  const credited = await creditFor(invoice, refund.amount, { refunds: [{ refund: refund.id, amount_refunded: refund.amount }] });
  const note = await stripe().creditNotes.create({
    invoice: invoiceId,
    ...credited,
    reason: "order_change",
    email_type: refund.status === "succeeded" ? "none" : "credit_note",
    refunds: [{ refund: refund.id, amount_refunded: refund.amount }],
    metadata: { simbacasa_refund: refund.id },
  }, { idempotencyKey: `membership-credit-note:${refund.id}` });
  return creditNoteFile(note);
}

export async function refundTestPayment(target: { payment_intent: string } | { charge: string }, cents: number, key: string, full: boolean,
  check?: (amount: number) => Promise<void>) {
  if (!membershipPaymentsEnabled()) throw new Error("Refund is unavailable");
  let alreadyRefunded = 0;
  for await (const refund of stripe().refunds.list({ ...target, limit: 50 })) {
    if (refund.status === "failed" || refund.status === "canceled") continue;
    if (refund.metadata?.simbacasa_refund === key) return refund;
    alreadyRefunded += refund.amount;
  }
  const amount = full ? cents - alreadyRefunded : cents;
  if (amount <= 0) return null;
  await check?.(amount);
  return stripe().refunds.create({ ...target, amount, metadata: { simbacasa_refund: key } }, { idempotencyKey: key });
}

export async function refundRemainingMembership(db: Executor, userId: string, subscriptionId: string, ended: Date, locale: MembershipLocale, notify = true) {
  const [payment] = await db.select().from(publishingMemberships).where(and(
    eq(publishingMemberships.userId, userId), like(publishingMemberships.externalRef, `renewal:${subscriptionId}:%`),
    lt(publishingMemberships.startsAt, ended), gt(publishingMemberships.endsAt, ended),
  )).limit(1);
  if (!payment?.externalRef || payment.amountCents === null || payment.currency !== "eur") return null;
  const invoiceId = payment.externalRef.split(":")[2];
  const cents = unusedContribution(payment.amountCents, payment.startsAt, payment.endsAt, ended);
  const key = `cancellation-refund:${invoiceId}`;
  if (cents > 0) {
    const refund = await refundAnnualInvoice(invoiceId, cents, key);
    if (notify) await queueRefundEmail(db, userId, locale, refund, { reference: subscriptionId });
    await db.insert(membershipBillingEvents).values({
      key, userId, kind: "cancellation-refund",
      details: { invoiceId, cents, refundId: refund?.id, status: refund?.status, endedAt: ended.toISOString() },
    }).onConflictDoNothing();
    return { cents: refund?.amount ?? cents, refundId: refund?.id, status: refund?.status, creditNote: refund?.creditNote };
  }
  return null;
}
