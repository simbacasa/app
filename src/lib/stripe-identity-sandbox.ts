import { createHmac } from "node:crypto";
import Stripe from "stripe";
import { z } from "zod";
import type { ProviderReading } from "./didit-identity-event";
import { identityTesters, identityChecksMode, type IdentityFailureReason } from "./hosted-identity-policy";

const reference = /^vs_[a-zA-Z0-9]+$/;
const uuid = z.uuid();
const sessionLifetime = 48 * 60 * 60 * 1000;

/**
 * The test account's settings are STRIPE_IDENTITY_SANDBOX_*, the real account's are STRIPE_IDENTITY_LIVE_*.
 * The mode comes from identityChecksMode, like Didit's. A key for the other mode turns Stripe off.
 */
export function stripeIdentitySandboxConfig(env = process.env) {
  const mode = identityChecksMode(env);
  if (!mode) return null;
  const setting = (name: string) => env[`STRIPE_IDENTITY_${mode === "live" ? "LIVE" : "SANDBOX"}_${name}`];
  const key = setting("KEY");
  const secret = setting("WEBHOOK_SECRET");
  const scope = uuid.safeParse(setting("SCOPE"));
  const referenceSecret = setting("REFERENCE_SECRET");
  // Everyone can use it. A list of ids can still narrow the test account to named testers.
  const testers = identityTesters(mode === "live" ? "*" : setting("USER_IDS") || "*");
  if (!key?.startsWith(mode === "live" ? "rk_live_" : "rk_test_") || !secret?.startsWith("whsec_")
    || !scope.success || !referenceSecret || referenceSecret.length < 32 || !testers) return null;
  // ENABLED=false stops new checks while results and deletions still arrive.
  return { mode, key, secret, scope: scope.data, referenceSecret, testers, startEnabled: setting("ENABLED") !== "false" };
}

type Config = NonNullable<ReturnType<typeof stripeIdentitySandboxConfig>>;
function sessions(config: Config) {
  return new Stripe(config.key, { maxNetworkRetries: 0, timeout: 8000 }).identity.verificationSessions;
}

function ownSession(config: Config, session: Stripe.Identity.VerificationSession) {
  if (session.livemode !== (config.mode === "live") || !reference.test(session.id) || session.type !== "document") {
    throw new Error("Unexpected Identity session.");
  }
  return session;
}

export async function retrieveStripeIdentity(config: Config, id: string) {
  if (!reference.test(id)) throw new Error("Invalid Identity session.");
  return ownSession(config, await sessions(config).retrieve(id));
}

/**
 * Name and birth date of a passed check, only for src/lib/identity-code.ts. Never store, log or show them.
 * The birth date needs a restricted key that may read "Recent Detailed Verification Results".
 */
export async function readStripeIdentity(attempt: { sessionRef: string; providerApplicationId: string | null }) {
  const config = stripeIdentitySandboxConfig();
  if (!config || config.scope !== attempt.providerApplicationId || !reference.test(attempt.sessionRef)) return null;
  const session = ownSession(config, await sessions(config).retrieve(attempt.sessionRef, { expand: ["verified_outputs.dob"] }));
  const { first_name, last_name, dob } = session.verified_outputs ?? {};
  if (session.status !== "verified" || session.redaction || !dob?.year || !dob.month || !dob.day) return null;
  const two = (value: number) => String(value).padStart(2, "0");
  return { firstName: first_name ?? "", lastName: last_name ?? "", birthDate: `${dob.year}-${two(dob.month)}-${two(dob.day)}` };
}

function opaqueReference(config: Config, attemptKey: string) {
  return createHmac("sha256", config.referenceSecret).update(attemptKey).digest("hex");
}

export async function startStripeIdentity(config: Config, attemptKey: string, callback: URL, reuse?: string) {
  const opaque = opaqueReference(config, attemptKey);
  const session = reuse
    ? await retrieveStripeIdentity(config, reuse)
    : ownSession(config, await sessions(config).create({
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

export function normaliseStripeIdentity(session: Stripe.Identity.VerificationSession): ProviderReading {
  if (session.status === "verified") return { status: "verified" };
  if (session.status === "canceled") return { status: "expired", failureReason: "cancelled" };
  if (session.status === "requires_input" && session.last_error) {
    return { status: "inconclusive", failureReason: normalisedFailure(session.last_error.code) };
  }
  return { status: "pending", waitingFor: session.status === "requires_input" ? "applicant" : "provider" };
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
  const updated = ownSession(config, await sessions(config).redact(id, {}, { idempotencyKey: "simbacasa-identity-redact-" + id }));
  if (updated.redaction?.status === "redacted") return "confirmed";
  if (updated.redaction?.status === "processing") return "requested";
  throw new Error("Identity redaction not acknowledged.");
}
