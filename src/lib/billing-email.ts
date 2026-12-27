import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { emailRetryStates, isEmailDispatchRetry, staleEmailAttemptMs, type EmailDispatchState } from "./email-dispatch-status";
import { emailArtwork } from "./transactional-email/artwork";
import { cleanEmailSubject, emailSenderName } from "./transactional-email/branding";
import { renderDeliveryEmail, type CreditNoteFile, type EmailDesign } from "./transactional-email/render";
import { createHash } from "node:crypto";
import { and, eq, inArray, like, lte, or, sql, type SQLWrapper } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import { billingEmailDispatches } from "@/db/schema";
import {
  billingEmailAllowed, billingEmailsToEveryone, isHostedStaging, isStagingEmailEnvironment, membershipPaymentsEnabled,
  membershipTestEmails, membershipTestInbox, undeliverableAddress,
} from "./membership-contract";
import { reportError } from "./report-error";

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
 * Account emails. Production and hosted staging send to anyone; local development only to test inboxes.
 * Billing emails follow billingEmailAllowed() in membership-contract.ts.
 */
export function accountEmailDeliveryAvailable(to: string) {
  if (!emailProviderConfigured() || undeliverableAddress(to)) return false;
  return productionAccountEmail() || isHostedStaging() || membershipTestInbox(to);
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

async function inlineEmailImage(cid: string, path: string) {
  const image = await readFile(join(process.cwd(), "public", path)).catch(() => undefined);
  // Keep the payload small. The HTML defaults to the public PNG if embedding is unavailable.
  if (!image || image.length > 48 * 1024) return undefined;
  return { cid, name: basename(path), mime_type: "image/png", content: image.toString("base64") };
}

async function creditNotePdf({ pdf }: CreditNoteFile) {
  try {
    const url = new URL(pdf);
    if (url.protocol !== "https:" || !url.hostname.endsWith(".stripe.com")) return undefined;
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const file = Buffer.from(await response.arrayBuffer());
    return response.ok && file.subarray(0, 5).toString() === "%PDF-" ? file.toString("base64") : undefined;
  } catch { return undefined; }
}

/** The email still goes out when Stripe's PDF can't be fetched. It then has a download link instead. */
async function withCreditNote(text: string, design?: EmailDesign) {
  const note = design?.creditNote;
  if (!note) return { text, design };
  const content = await creditNotePdf(note);
  const line = content ? `Your credit note ${note.number} is attached.` : `Download your credit note ${note.number}: ${note.pdf}`;
  const add = (body: string) => `${body}\n\n${line}`;
  return {
    text: add(text),
    design: { ...design, ...(design.delivery ? {
      delivery: { ...design.delivery, en: { ...design.delivery.en, text: add(design.delivery.en.text) } },
    } : {}) },
    file: content && { name: `simbacasa-credit-note-${note.number}.pdf`, content },
  };
}

/** A file made here, base64 encoded. */
export type EmailAttachment = { name: string; content: string };

/** Include accepted dispatches to reconcile a crash before the parent record was marked sent. */
export function billingDispatchReady(dispatch: { state: PgColumn; retryAt: PgColumn }, now: Date) {
  return or(eq(dispatch.state, "accepted"), and(inArray(dispatch.state, emailRetryStates), lte(dispatch.retryAt, now)));
}

/** Emails of one kind that the provider refused for now and that may be tried again. */
export function dueEmailRetries(prefix: string, now = new Date()) {
  return getDb().select({ key: billingEmailDispatches.key }).from(billingEmailDispatches).where(and(
    like(billingEmailDispatches.key, `${prefix}%`), inArray(billingEmailDispatches.state, emailRetryStates),
    lte(billingEmailDispatches.retryAt, now)));
}

/** The provider took this email. */
export async function billingEmailAccepted(key: string) {
  const [dispatch] = await getDb().select({ state: billingEmailDispatches.state }).from(billingEmailDispatches)
    .where(eq(billingEmailDispatches.key, key));
  return dispatch?.state === "accepted";
}

/** The provider refused this email for now, for example because the daily limit is reached. */
export async function emailWaiting(key: string) {
  const [dispatch] = await getDb().select({ state: billingEmailDispatches.state }).from(billingEmailDispatches)
    .where(eq(billingEmailDispatches.key, key));
  return Boolean(dispatch && isEmailDispatchRetry(dispatch.state));
}

export async function sendBillingEmail(key: string, to: string, subject: string, text: string, design?: EmailDesign, attachment?: EmailAttachment) {
  if (!billingEmailConfigured() || !billingEmailAllowed(to)) return false;
  return sendTransactionalEmail(key, to, subject, text, design, attachment);
}

// Callers decide who may receive mail: sendBillingEmail and sendAccountEmail.
// Subjects are sent exactly as written, with no test mark, so staging mail matches production
// (decided by Ezequiel on 19 Dec 2026: staging testers know they are on staging).
async function sendTransactionalEmail(key: string, to: string, subject: string, message: string, layout?: EmailDesign, attachment?: EmailAttachment) {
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
    const { text, design, file = attachment } = await withCreditNote(message, layout);
    const zepto = process.env.ZEPTOMAIL_SEND_TOKEN;
    const from = process.env.MEMBERSHIP_EMAIL_FROM || "hello@simbacasa.com";
    const artwork = design && emailArtwork[design.scenario];
    const inlineImages = zepto && design ? (await Promise.all([
      inlineEmailImage("simbacasa-wordmark", "brand/email/wordmark.png"),
      artwork?.inline ? inlineEmailImage("simbacasa-illustration", artwork.path) : undefined,
    ])).filter(image => image !== undefined) : [];
    const source = (cid: string) => inlineImages.some(image => image.cid === cid) ? `cid:${cid}` : undefined;
    const rendered = design && renderDeliveryEmail(design, text, undefined,
      source("simbacasa-wordmark"), source("simbacasa-illustration"));
    const approvedSubject = cleanEmailSubject(rendered?.subject ?? subject);
    const response = zepto
      ? await fetch("https://cpaas.zoho.eu/v1.1/email", {
        method: "POST", headers: { Authorization: `Zoho-enczapikey ${zepto}`, "content-type": "application/json" },
        body: JSON.stringify({ from: { address: from, name: emailSenderName }, to: [{ email_address: { address: to } }],
          subject: approvedSubject, textbody: rendered?.text ?? text, ...(rendered ? { htmlbody: rendered.html } : {}), client_reference: key,
          ...(inlineImages.length ? { inline_images: inlineImages } : {}),
          ...(file ? { attachments: [{ ...file, mime_type: "application/pdf" }] } : {}),
          idempotency_key: createHash("sha256").update(key).digest("hex"), track_opens: false, track_clicks: false }),
        signal: AbortSignal.timeout(8000),
      })
      : await fetch("https://api.resend.com/emails", {
        method: "POST", headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json", "Idempotency-Key": key },
        body: JSON.stringify({ from: `${emailSenderName} <${from.replace(/^.*<([^<>]+)>\s*$/, "$1")}>`, to: [to], subject: approvedSubject, text: rendered?.text ?? text, ...(rendered ? { html: rendered.html } : {}),
          ...(file ? { attachments: [{ filename: file.name, content: file.content }] } : {}) }), signal: AbortSignal.timeout(8000),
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
  if (state !== "accepted") reportError(null, `Email not sent: ${state}`);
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
