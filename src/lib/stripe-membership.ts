import { isHostedStaging } from "./membership-contract";
import { crossBorderTurnoverHold } from "./membership-turnover";
import { membershipCheckoutTax, membershipTaxMode, membershipTaxPhase } from "./membership-tax";
/**
 * Paying for a year of membership with Stripe Checkout (decided 13 Nov 2026:
 * €25 suggested, €50, or your own amount from €10; one payment, 12 months,
 * no automatic renewal; Stripe emails the receipt).
 *
 * The amount is set here, not with Stripe prices, so test and live work the
 * same way and "your own amount" needs nothing extra in Stripe.
 *
 * A payment becomes a row in publishing_memberships (source 'payment',
 * external_ref = the Checkout Session id). Two things record it, whichever
 * comes first, and recording twice does nothing:
 *  - the webhook (/api/stripe-webhook), and
 *  - the membership page, when Stripe sends the member back after paying.
 *
 *   STRIPE_SECRET_KEY      secret or restricted key (needs Checkout Sessions: write)
 *   STRIPE_WEBHOOK_SECRET  signing secret of the /api/stripe-webhook endpoint
 */
import Stripe from "stripe";
import { and, desc, eq, gt } from "drizzle-orm";
import { getDb } from "@/db";
import { publishingMemberships } from "@/db/schema";
import { siteUrl } from "./bot";

export const MIN_EUROS = 10;
/** Stripe's own ceiling for one payment. */
const MAX_CENTS = 99_999_999;

let client: Stripe | null = null;

export function isStripeConfigured(): boolean {
  const key = process.env.STRIPE_SECRET_KEY;
  if (isHostedStaging()) return process.env.MEMBERSHIP_PAYMENTS === "sandbox" && /^(sk|rk)_test_/.test(key ?? "");
  return Boolean(key);
}

export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || !isStripeConfigured()) throw new Error("Stripe is not configured for this environment.");
  client ??= new Stripe(key);
  return client;
}

/** Euros as typed (25, "12.50", "12,5") to cents, or null if it isn't a valid amount. */
export function amountToCents(amount: unknown): number | null {
  const text = typeof amount === "number" ? String(amount) : typeof amount === "string" ? amount.trim().replace(",", ".") : "";
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const cents = Math.round(Number(text) * 100);
  return cents >= MIN_EUROS * 100 && cents <= MAX_CENTS ? cents : null;
}

const SIMPLIFIED_INVOICE_MAX_CENTS = 25_000;

export function hasSimplifiedInvoiceAmount(cents: number): boolean {
  return cents <= SIMPLIFIED_INVOICE_MAX_CENTS;
}

export function membershipBillingAddressCollection(cents: number): "auto" | "required" {
  return process.env.STRIPE_SIMPLIFIED_INVOICES === "1" && hasSimplifiedInvoiceAmount(cents) ? "auto" : "required";
}

export function membershipCheckoutBilling(cents: number): Pick<Stripe.Checkout.SessionCreateParams, "billing_address_collection" | "name_collection"> {
  const address = membershipTaxMode() === "stripe-tax" ? "required" : membershipBillingAddressCollection(cents);
  return {
    billing_address_collection: address,
    ...(address === "required" ? { name_collection: { individual: { enabled: true }, business: { enabled: true, optional: true } } } : {}),
  };
}

export function hasInvoiceReference(reference: string | null): boolean {
  return Boolean(reference && (/^renewal:sub_[A-Za-z0-9_]+:in_[A-Za-z0-9_]+$/.test(reference) || /^cs_test_[A-Za-z0-9_]+$/.test(reference)));
}

export async function membershipInvoiceUrl(userId: string, reference: string): Promise<string | null> {
  if (!/^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY ?? "") || !hasInvoiceReference(reference)) return null;
  let invoiceId: string | undefined;
  if (reference.startsWith("renewal:")) {
    invoiceId = reference.split(":")[2];
  } else {
    const session = await stripe().checkout.sessions.retrieve(reference);
    if (session.livemode || session.client_reference_id !== userId || session.payment_status !== "paid") return null;
    invoiceId = typeof session.invoice === "string" ? session.invoice : session.invoice?.id;
  }
  if (!invoiceId) return null;
  const invoice = await stripe().invoices.retrieve(invoiceId);
  if (invoice.livemode || invoice.status !== "paid" || !invoice.invoice_pdf) return null;
  const url = new URL(invoice.invoice_pdf);
  return url.protocol === "https:" && url.hostname.endsWith(".stripe.com") ? url.href : null;
}

/** A Stripe Checkout page for one year of membership. Returns its URL. */
export async function startCheckout(userId: string, cents: number): Promise<string> {
  if (!/^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY ?? "")) throw new Error("Membership checkout requires Stripe test mode");
  const taxMode = membershipTaxMode();
  const taxPhase = membershipTaxPhase();
  if (taxPhase === "destination-test" && (taxMode !== "stripe-tax" || crossBorderTurnoverHold(new Date(), undefined, cents))) {
    throw new Error("Cross-border tax review required");
  }
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    submit_type: "pay",
    invoice_creation: { enabled: true },
    ...membershipCheckoutTax(taxMode),
    ...membershipCheckoutBilling(cents),
    client_reference_id: userId,
    metadata: { userId, membershipTaxMode: taxMode, membershipTaxPhase: taxPhase },
    line_items: [{
      quantity: 1,
      price_data: {
        currency: "eur",
        unit_amount: cents,
        tax_behavior: "inclusive",
        product_data: { name: "SimbaCasa annual membership",
          ...(taxMode === "stripe-tax" && process.env.STRIPE_MEMBERSHIP_TAX_CODE
            ? { tax_code: process.env.STRIPE_MEMBERSHIP_TAX_CODE } : {}) },
      },
    }],
    success_url: siteUrl("/membership?paid={CHECKOUT_SESSION_ID}"),
    cancel_url: siteUrl("/membership"),
  });
  if (!session.url) throw new Error("Stripe returned no checkout URL.");
  return session.url;
}

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

/**
 * Turn a paid Checkout Session into a year of membership. A renewal before the
 * current year ends starts when it ends. Returns the membership's end, or null
 * if the session isn't a paid membership. Safe to call more than once.
 */
export async function recordPayment(session: Stripe.Checkout.Session, now = new Date()): Promise<Date | null> {
  const userId = session.client_reference_id;
  if (!userId || session.metadata?.purpose === "community-joining" || session.payment_status !== "paid" || session.mode !== "payment") return null;
  const db = getDb();
  return db.transaction(async (tx) => {
    const [already] = await tx.select({ endsAt: publishingMemberships.endsAt }).from(publishingMemberships)
      .where(eq(publishingMemberships.externalRef, session.id));
    if (already) return already.endsAt;

    const [current] = await tx.select({ endsAt: publishingMemberships.endsAt }).from(publishingMemberships)
      .where(and(eq(publishingMemberships.userId, userId), gt(publishingMemberships.endsAt, now)))
      .orderBy(desc(publishingMemberships.endsAt)).limit(1);
    const startsAt = current?.endsAt ?? now;
    const endsAt = new Date(startsAt.getTime() + YEAR_MS);
    const inserted = await tx.insert(publishingMemberships).values({
      userId, startsAt, endsAt, source: "payment", externalRef: session.id,
      amountCents: session.amount_total, currency: session.currency,
    }).onConflictDoNothing({ target: publishingMemberships.externalRef }).returning({ endsAt: publishingMemberships.endsAt });
    return inserted[0]?.endsAt ?? endsAt;
  });
}

/** Back from Stripe: record the session if it's this member's and it's paid. */
export async function recordReturn(userId: string, sessionId: string): Promise<Date | null> {
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return null;
  const session = await stripe().checkout.sessions.retrieve(sessionId);
  if (session.client_reference_id !== userId) return null;
  return recordPayment(session);
}

/** A verified webhook event, or null if the signature doesn't match. */
export async function verifyWebhook(body: string, signature: string | null): Promise<Stripe.Event | null> {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !signature) return null;
  try {
    const event = await stripe().webhooks.constructEventAsync(body, signature, secret);
    return isHostedStaging() && event.livemode ? null : event;
  } catch {
    return null;
  }
}

/** The member's current membership end, if they have one now. */
export async function membershipEnd(userId: string, now = new Date()): Promise<Date | null> {
  const [row] = await getDb().select({ endsAt: publishingMemberships.endsAt }).from(publishingMemberships)
    .where(and(eq(publishingMemberships.userId, userId), gt(publishingMemberships.endsAt, now)))
    .orderBy(desc(publishingMemberships.endsAt)).limit(1);
  return row?.endsAt ?? null;
}
