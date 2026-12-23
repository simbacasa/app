import { brandedEmailSubject } from "./transactional-email/branding";
import { renderDeliveryEmail, type EmailDesign } from "./transactional-email/render";
import { createHash } from "node:crypto";
import { and, eq, inArray, lte, or, sql, type SQLWrapper } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import { billingEmailDispatches } from "@/db/schema";
import {
  billingEmailAllowed, billingEmailsToEveryone, isHostedStaging, isStagingEmailEnvironment, membershipPaymentsEnabled,
  membershipTestEmails, membershipTestInbox, undeliverableAddress,
} from "./membership-contract";

export function billingEmailConfigured() {
  return membershipPaymentsEnabled() && emailProviderConfigured();
}

function emailProviderConfigured() {
  return Boolean(process.env.ZEPTOMAIL_SEND_TOKEN || (process.env.RESEND_API_KEY && process.env.MEMBERSHIP_EMAIL_FROM));
}

function productionAccountEmail() {
  return !isStagingEmailEnvironment() && process.env.NODE_ENV === "production" && process.env.VERCEL_ENV === "production";
}

/**
 * Account emails. Production needs its on-switch; hosted staging sends to anyone, because testers
 * sign up with their own addresses; local development only to test inboxes.
 * Billing emails follow billingEmailAllowed() in membership-contract.ts.
 */
export function accountEmailDeliveryAvailable(to: string) {
  if (!emailProviderConfigured() || undeliverableAddress(to)) return false;
  if (productionAccountEmail()) return process.env.ACCOUNT_EMAIL_DELIVERY_ENABLED === "1";
  return isHostedStaging() || membershipTestInbox(to);
}

/** SQL version of billingEmailAllowed(), for picking queued billing emails. */
export function billingRecipientCondition(email: SQLWrapper) {
  return billingEmailsToEveryone()
    ? sql`lower(${email}) not like '%.invalid'`
    : inArray(email, membershipTestEmails());
}

/** Whether any address at all may receive billing emails here. */
export function billingRecipientsExist() {
  return billingEmailsToEveryone() || membershipTestEmails().length > 0;
}

export async function sendAccountEmail(key: string, to: string, subject: string, text: string, design?: EmailDesign) {
  if (!accountEmailDeliveryAvailable(to)) return false;
  return sendTransactionalEmail(key, to, subject, text, design);
}

/** Include accepted dispatches to reconcile a crash before the parent record was marked sent. */
export function billingDispatchReady(dispatch: { state: PgColumn; retryAt: PgColumn }, now: Date) {
  return or(eq(dispatch.state, "accepted"), and(eq(dispatch.state, "retry"), lte(dispatch.retryAt, now)));
}

export async function sendBillingEmail(key: string, to: string, subject: string, text: string, design?: EmailDesign) {
  if (!billingEmailConfigured() || !billingEmailAllowed(to)) return false;
  return sendTransactionalEmail(key, to, subject, text, design);
}

// Callers decide who may receive mail: sendBillingEmail and sendAccountEmail.
// Subjects are sent exactly as written, with no test mark, so staging mail matches production
// (decided by Ezequiel on 19 Dec 2026: staging testers know they are on staging).
async function sendTransactionalEmail(key: string, to: string, subject: string, text: string, design?: EmailDesign) {
  const db = getDb();
  const attemptedAt = new Date();
  const [claim] = await db.insert(billingEmailDispatches)
    .values({ key, state: "sending", attemptedAt })
    .onConflictDoUpdate({ target: billingEmailDispatches.key, set: { state: "sending", attemptedAt, retryAt: null },
      setWhere: and(eq(billingEmailDispatches.state, "retry"), lte(billingEmailDispatches.retryAt, attemptedAt)) })
    .returning({ key: billingEmailDispatches.key });
  if (!claim) {
    const [existing] = await db.select({ state: billingEmailDispatches.state }).from(billingEmailDispatches)
      .where(eq(billingEmailDispatches.key, key));
    return existing?.state === "accepted";
  }

  let state: "retry" | "review" | "accepted" = "review";
  let retryAt: Date | null = null;
  let providerReference: string | null = null;
  try {
    const zepto = process.env.ZEPTOMAIL_SEND_TOKEN;
    const from = process.env.MEMBERSHIP_EMAIL_FROM || "hello@simbacasa.com";
    const rendered = design && renderDeliveryEmail(design, text);
    const approvedSubject = brandedEmailSubject(rendered?.subject ?? subject);
    const response = zepto
      ? await fetch("https://cpaas.zoho.eu/v1.1/email", {
        method: "POST", headers: { Authorization: `Zoho-enczapikey ${zepto}`, "content-type": "application/json" },
        body: JSON.stringify({ from: { address: from, name: "SimbaCasa" }, to: [{ email_address: { address: to } }],
          subject: approvedSubject, textbody: rendered?.text ?? text, ...(rendered ? { htmlbody: rendered.html } : {}), client_reference: key,
          idempotency_key: createHash("sha256").update(key).digest("hex"), track_opens: false, track_clicks: false }),
        signal: AbortSignal.timeout(8000),
      })
      : await fetch("https://api.resend.com/emails", {
        method: "POST", headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json", "Idempotency-Key": key },
        body: JSON.stringify({ from, to: [to], subject: approvedSubject, text: rendered?.text ?? text, ...(rendered ? { html: rendered.html } : {}) }), signal: AbortSignal.timeout(8000),
      });
    if (response.ok) {
      state = "accepted";
      const result = await response.json().catch(() => null);
      const reference = result?.request_id ?? result?.id;
      if (typeof reference === "string") providerReference = reference;
    } else if ([401, 403, 429].includes(response.status)) {
      // The provider rejected the request. Retry after rate limits or credential failures.
      const seconds = Number(response.headers.get("Retry-After")) || 600;
      retryAt = new Date(Date.now() + seconds * 1000);
      state = "retry";
    }
  } catch {
    // A timeout may happen after acceptance. Check provider logs before any replay.
  }
  await db.update(billingEmailDispatches).set({ state, retryAt, providerReference }).where(eq(billingEmailDispatches.key, key));
  return state === "accepted";
}

export async function billingEmailDeliveryCounts() {
  const oldestSending = new Date(Date.now() - 10 * 60_000);
  const rows = await getDb().select({
    state: billingEmailDispatches.state, count: sql<number>`count(*)::int`,
  }).from(billingEmailDispatches).where(or(
    eq(billingEmailDispatches.state, "retry"), eq(billingEmailDispatches.state, "review"),
    and(eq(billingEmailDispatches.state, "sending"), lte(billingEmailDispatches.attemptedAt, oldestSending)),
  )).groupBy(billingEmailDispatches.state);
  return Object.fromEntries(rows.map(row => [row.state, row.count]));
}
