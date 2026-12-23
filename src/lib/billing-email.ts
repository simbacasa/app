import { emailRetryStates, staleEmailAttemptMs, type EmailDispatchState } from "./email-dispatch-status";
import { brandedEmailSubject } from "./transactional-email/branding";
import { renderDeliveryEmail, type EmailDesign } from "./transactional-email/render";
import { createHash } from "node:crypto";
import { and, eq, inArray, lte, or, sql, type SQLWrapper } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import { billingEmailDispatches } from "@/db/schema";
import {
  billingEmailAllowed, isHostedStaging, isStagingEmailEnvironment, membershipPaymentsEnabled,
  membershipTestEmails, membershipTestInbox, undeliverableAddress,
} from "./membership-contract";

export function billingEmailConfigured() {
  return membershipPaymentsEnabled() && Boolean(emailProvider());
}

function emailProvider() {
  const env = process.env;
  if (isHostedStaging()) {
    const from = env.STAGING_MEMBERSHIP_EMAIL_FROM?.trim();
    if (!from || !membershipTestEmails().length) return null;
    const zepto = env.STAGING_ZEPTOMAIL_SEND_TOKEN?.trim();
    const resend = env.STAGING_RESEND_API_KEY?.trim();
    if (zepto && zepto === env.ZEPTOMAIL_SEND_TOKEN?.trim()) return null;
    if (resend && resend === env.RESEND_API_KEY?.trim()) return null;
    return zepto || resend ? { zepto, resend, from } : null;
  }
  const zepto = env.ZEPTOMAIL_SEND_TOKEN;
  const resend = env.RESEND_API_KEY;
  if (!zepto && !(resend && env.MEMBERSHIP_EMAIL_FROM)) return null;
  return { zepto, resend, from: env.MEMBERSHIP_EMAIL_FROM || "hello@simbacasa.com" };
}

function productionAccountEmail() {
  return !isStagingEmailEnvironment() && process.env.NODE_ENV === "production" && process.env.VERCEL_ENV === "production";
}

export function accountEmailDeliveryAvailable(to: string) {
  if (!emailProvider() || undeliverableAddress(to)) return false;
  if (productionAccountEmail()) return process.env.ACCOUNT_EMAIL_DELIVERY_ENABLED === "1";
  return membershipTestInbox(to);
}

/** SQL version of billingEmailAllowed(), for picking queued billing emails. */
export function billingRecipientCondition(email: SQLWrapper) {
  const recipients = membershipTestEmails();
  if (!isHostedStaging()) return inArray(email, recipients);
  return recipients.length ? inArray(sql`lower(trim(${email}))`, recipients) : sql`false`;
}

/** Whether any address at all may receive billing emails here. */
export function billingRecipientsExist() {
  return membershipTestEmails().length > 0;
}

export async function sendAccountEmail(key: string, to: string, subject: string, text: string, design?: EmailDesign) {
  if (!accountEmailDeliveryAvailable(to)) return false;
  return sendTransactionalEmail(key, to, subject, text, design);
}

/** Include accepted dispatches to reconcile a crash before the parent record was marked sent. */
export function billingDispatchReady(dispatch: { state: PgColumn; retryAt: PgColumn }, now: Date) {
  return or(eq(dispatch.state, "accepted"), and(inArray(dispatch.state, emailRetryStates), lte(dispatch.retryAt, now)));
}

export async function sendBillingEmail(key: string, to: string, subject: string, text: string, design?: EmailDesign) {
  if (!billingEmailConfigured() || !billingEmailAllowed(to)) return false;
  return sendTransactionalEmail(key, to, subject, text, design);
}

// Callers decide who may receive mail: sendBillingEmail and sendAccountEmail.
// Subjects are sent exactly as written, with no test mark, so staging mail matches production
// (decided by Ezequiel on 19 Dec 2026: staging testers know they are on staging).
async function sendTransactionalEmail(key: string, to: string, subject: string, text: string, design?: EmailDesign) {
  const provider = emailProvider();
  if (!provider) return false;
  const db = getDb();
  const attemptedAt = new Date();
  const [claim] = await db.insert(billingEmailDispatches)
    .values({ key, state: "sending", attemptedAt })
    .onConflictDoUpdate({ target: billingEmailDispatches.key, set: { state: "sending", attemptedAt, retryAt: null },
      setWhere: and(inArray(billingEmailDispatches.state, emailRetryStates), lte(billingEmailDispatches.retryAt, attemptedAt)) })
    .returning({ key: billingEmailDispatches.key });
  if (!claim) {
    const [existing] = await db.select({ state: billingEmailDispatches.state }).from(billingEmailDispatches)
      .where(eq(billingEmailDispatches.key, key));
    return existing?.state === "accepted";
  }

  let state: EmailDispatchState = "review";
  let retryAt: Date | null = null;
  let providerReference: string | null = null;
  try {
    const { zepto, resend, from } = provider;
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
        method: "POST", headers: { Authorization: `Bearer ${resend}`, "content-type": "application/json", "Idempotency-Key": key },
        body: JSON.stringify({ from, to: [to], subject: approvedSubject, text: rendered?.text ?? text, ...(rendered ? { html: rendered.html } : {}) }), signal: AbortSignal.timeout(8000),
      });
    const result = await response.json().catch(() => null);
    const error = result?.error;
    const codes = zepto && error ? [error.code,
      ...(Array.isArray(error.details) ? error.details.map((detail: { code?: unknown } | null) => detail?.code) : []),
    ] : [];
    if (codes.some(code => code === "LE_101" || code === "LE_102")) {
      state = "retry-credits";
    } else if (codes.some(code => code === "SMI_115" || code === "SM_151" || code === "SM_133" || code === "SM_128")) {
      state = "retry-quota";
    } else if (response.ok && !error) {
      state = "accepted";
      const reference = result?.request_id ?? result?.id;
      if (typeof reference === "string") providerReference = reference;
    } else if ([401, 403, 429].includes(response.status)) {
      state = "retry";
    } else if ([400, 422].includes(response.status)) {
      state = "failed";
    }
    if (state === "retry" || state === "retry-credits" || state === "retry-quota") {
      const header = response.headers.get("Retry-After");
      const now = Date.now();
      const requested = header && /^\d+$/.test(header) ? now + Number(header) * 1000 : Date.parse(header ?? "");
      const fallback = state === "retry" ? 600_000 : 3_600_000;
      retryAt = new Date(Number.isFinite(requested) && requested > now ? requested : now + fallback);
    }
  } catch {
    // A timeout may happen after acceptance. Check provider logs before any replay.
  }
  await db.update(billingEmailDispatches).set({ state, retryAt, providerReference }).where(eq(billingEmailDispatches.key, key));
  return state === "accepted";
}

export async function billingEmailDeliveryCounts() {
  const oldestSending = new Date(Date.now() - staleEmailAttemptMs);
  const rows = await getDb().select({
    state: billingEmailDispatches.state, count: sql<number>`count(*)::int`,
  }).from(billingEmailDispatches).where(or(
    inArray(billingEmailDispatches.state, emailRetryStates), eq(billingEmailDispatches.state, "review"),
    eq(billingEmailDispatches.state, "failed"),
    and(eq(billingEmailDispatches.state, "sending"), lte(billingEmailDispatches.attemptedAt, oldestSending)),
  )).groupBy(billingEmailDispatches.state);
  return Object.fromEntries(rows.map(row => [row.state, row.count]));
}
