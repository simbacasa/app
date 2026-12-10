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
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Missing STRIPE_SECRET_KEY.");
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

/** A Stripe Checkout page for one year of membership. Returns its URL. */
export async function startCheckout(userId: string, cents: number): Promise<string> {
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    submit_type: "pay",
    client_reference_id: userId,
    metadata: { userId },
    line_items: [{
      quantity: 1,
      price_data: {
        currency: "eur",
        unit_amount: cents,
        product_data: { name: "SimbaCasa membership, one year" },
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
  if (!userId || session.payment_status !== "paid" || session.mode !== "payment") return null;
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
    return await stripe().webhooks.constructEventAsync(body, signature, secret);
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
