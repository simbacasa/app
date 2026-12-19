import { createHmac } from "node:crypto";
import Stripe from "stripe";
import { z } from "zod";
import { sandboxIdentityEnvironment, type IdentityFailureReason } from "./hosted-identity-policy";

const reference = /^vs_[a-zA-Z0-9]+$/;
const uuid = z.uuid();
const sessionLifetime = 48 * 60 * 60 * 1000;

export function stripeIdentitySandboxConfig(env = process.env) {
  const key = env.STRIPE_IDENTITY_SANDBOX_KEY;
  const secret = env.STRIPE_IDENTITY_SANDBOX_WEBHOOK_SECRET;
  const scope = uuid.safeParse(env.STRIPE_IDENTITY_SANDBOX_SCOPE);
  const referenceSecret = env.STRIPE_IDENTITY_SANDBOX_REFERENCE_SECRET;
  if (!sandboxIdentityEnvironment(env) || !key?.startsWith("rk_test_") || !secret?.startsWith("whsec_")
    || !scope.success || !referenceSecret || referenceSecret.length < 32) return null;
  const testers = new Set((env.STRIPE_IDENTITY_SANDBOX_USER_IDS ?? "").split(",").map(value => value.trim()).filter(Boolean));
  return { key, secret, scope: scope.data, referenceSecret, testers, startEnabled: env.STRIPE_IDENTITY_SANDBOX_ENABLED === "true" };
}

type Config = NonNullable<ReturnType<typeof stripeIdentitySandboxConfig>>;
function sessions(config: Config) {
  return new Stripe(config.key, { maxNetworkRetries: 0, timeout: 8000 }).identity.verificationSessions;
}

function testSession(session: Stripe.Identity.VerificationSession) {
  if (session.livemode !== false || !reference.test(session.id) || session.type !== "document") {
    throw new Error("Unexpected Identity session.");
  }
  return session;
}

export async function retrieveStripeIdentity(config: Config, id: string) {
  if (!reference.test(id)) throw new Error("Invalid Identity session.");
  return testSession(await sessions(config).retrieve(id));
}

function opaqueReference(config: Config, attemptKey: string) {
  return createHmac("sha256", config.referenceSecret).update(attemptKey).digest("hex");
}

export async function startStripeIdentity(config: Config, attemptKey: string, callback: URL, reuse?: string) {
  const opaque = opaqueReference(config, attemptKey);
  const session = reuse
    ? await retrieveStripeIdentity(config, reuse)
    : testSession(await sessions(config).create({
      type: "document",
      options: { document: { require_matching_selfie: true } },
      metadata: { simba_attempt: opaque },
      return_url: callback.toString(),
    }, { idempotencyKey: "simbacasa-identity-" + opaque }));
  if (session.metadata?.simba_attempt !== opaque || session.options?.document?.require_matching_selfie !== true) {
    throw new Error("Unexpected Identity session configuration.");
  }
  if (session.status !== "requires_input" || !session.url || session.redaction || normaliseStripeIdentity(session).failureReason === "human-review"
    || normaliseStripeIdentity(session).failureReason === "consent-declined") return null;
  const hosted = new URL(session.url);
  if (hosted.origin !== "https://verify.stripe.com" || hosted.username || hosted.password) throw new Error("Unexpected Identity redirect.");
  return { sessionRef: session.id, hosted, expiresAt: new Date(session.created * 1000 + sessionLifetime) };
}

function normalisedFailure(code: string | null): IdentityFailureReason {
  if (code === "consent_declined") return "consent-declined";
  if (code === "country_not_supported" || code === "document_type_not_supported") return "unsupported-document";
  if (code === "abandoned" || code === "document_expired" || code === "device_not_supported") return "retryable";
  return "human-review";
}

export function normaliseStripeIdentity(session: Stripe.Identity.VerificationSession): {
  status: "pending" | "verified" | "inconclusive" | "expired";
  failureReason?: IdentityFailureReason;
} {
  if (session.status === "verified") return { status: "verified" };
  if (session.status === "canceled") return { status: "expired", failureReason: "cancelled" };
  if (session.status === "requires_input" && session.last_error) {
    return { status: "inconclusive", failureReason: normalisedFailure(session.last_error.code) };
  }
  return { status: "pending" };
}

export function authenticateStripeIdentityWebhook(config: Config, body: Buffer, signature: string) {
  try {
    return new Stripe(config.key).webhooks.constructEvent(body, signature, config.secret);
  } catch {
    return null;
  }
}

export async function redactStripeIdentity(scopedRef: string) {
  const [scope, id, extra] = scopedRef.split(":");
  const config = stripeIdentitySandboxConfig();
  if (!config || config.scope !== scope || extra !== undefined) throw new Error("Identity redaction unavailable.");
  const session = await retrieveStripeIdentity(config, id);
  if (session.redaction?.status === "redacted") return "confirmed";
  if (session.redaction?.status === "processing") return "requested";
  if (session.status === "processing") return "waiting";
  const updated = testSession(await sessions(config).redact(id, {}, { idempotencyKey: "simbacasa-identity-redact-" + id }));
  if (updated.redaction?.status === "redacted") return "confirmed";
  if (updated.redaction?.status === "processing") return "requested";
  throw new Error("Identity redaction not acknowledged.");
}
