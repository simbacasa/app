import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { getDb } from "@/db";
import { identityProviderAttempts } from "@/db/schema";
import { diditConfig, readDiditDecisionStatus } from "./didit-sandbox";
import { diditReading, type ProviderReading } from "./didit-identity-event";
import { diditProvider, stripeIdentityProvider } from "./hosted-identity-policy";
import { recordIdentityProviderEvent } from "./identity-provider";
import { normaliseStripeIdentity, retrieveStripeIdentity, stripeIdentitySandboxConfig } from "./stripe-identity-sandbox";

type Attempt = typeof identityProviderAttempts.$inferSelect;
type DiditEvent = Parameters<typeof recordIdentityProviderEvent>[0];

/** What the provider says about an attempt right now, or null if it can't tell us. Nothing is saved. */
export async function readHostedIdentity(attempt: Attempt): Promise<ProviderReading | null> {
  try {
    if (attempt.provider === diditProvider) {
      const status = await readDiditDecisionStatus(attempt);
      return status && diditReading(status);
    }
    const config = stripeIdentitySandboxConfig();
    if (attempt.provider !== stripeIdentityProvider || !config || config.scope !== attempt.providerApplicationId) return null;
    const session = await retrieveStripeIdentity(config, attempt.sessionRef);
    return session.redaction ? null : normaliseStripeIdentity(session);
  } catch {
    return null;
  }
}

/** The same answer for HQ, in Didit's words for both providers. */
export async function hostedIdentityStatus(attempt: Attempt) {
  if (attempt.evidenceCleanupQueuedAt) return null;
  if (attempt.provider === diditProvider) return readDiditDecisionStatus(attempt);
  const reading = await readHostedIdentity(attempt);
  if (reading?.status === "verified") return "Approved";
  if (reading?.status === "pending") return reading.waitingFor === "applicant" ? "In Progress" : "Processing";
  return null;
}

/** Stripe lets people go back and finish after these, also after declining consent. Older checks can still say "human-review". */
const stripeReopens = ["retryable", "unsupported-document", "consent-declined", "human-review"] as const;

/** A result can still change: nobody finished it, Didit's reviewer hasn't decided, or Stripe allows another go. */
function unsettled(attempt: Attempt) {
  if (attempt.supersededAt || attempt.evidenceCleanupQueuedAt) return false;
  if (attempt.status === "pending") return true;
  return attempt.status === "inconclusive" && (attempt.provider === diditProvider
    ? attempt.failureReason === "human-review"
    : stripeReopens.some(reason => reason === attempt.failureReason));
}

/** Ask the provider and save what changed, so a lost or late message from it can't leave anyone stuck. */
export async function refreshHostedIdentity(attempt: Attempt | undefined): Promise<ProviderReading | null> {
  if (!attempt?.providerApplicationId || !unsettled(attempt)) return null;
  const observedAt = new Date();
  const reading = await readHostedIdentity(attempt);
  if (reading && (reading.status !== attempt.status || (reading.failureReason ?? null) !== attempt.failureReason)) {
    await recordIdentityProviderEvent({
      provider: attempt.provider, applicationId: attempt.providerApplicationId, sessionRef: attempt.sessionRef,
      eventRef: `check-${observedAt.getTime()}`, status: reading.status, failureReason: reading.failureReason, observedAt,
    });
  }
  return reading;
}

/**
 * Didit's messages can arrive late or out of order, so its current answer decides.
 * If Didit can't be reached, or hasn't caught up with its own message, the signed message counts.
 */
export async function recordDiditEvent(event: DiditEvent) {
  const config = diditConfig();
  const attempt = event.applicationId && await getDb().query.identityProviderAttempts.findFirst({
    columns: { sessionRef: true, providerApplicationId: true },
    where: and(eq(identityProviderAttempts.provider, event.provider), eq(identityProviderAttempts.sessionRef, event.sessionRef),
      eq(identityProviderAttempts.providerApplicationId, event.applicationId)),
  });
  if (!attempt) return recordIdentityProviderEvent(event);
  const observedAt = new Date();
  const status = await readDiditDecisionStatus(attempt, config);
  const reading = status && diditReading(status);
  if (!reading || (reading.status === "pending" && event.status !== "pending")) return recordIdentityProviderEvent(event);
  return recordIdentityProviderEvent({ ...event, status: reading.status, failureReason: reading.failureReason, observedAt });
}

/** The daily job asks about every open check, before its documents are due for deletion. */
export async function reconcileHostedIdentity() {
  const attempts = identityProviderAttempts;
  const open = await getDb().select().from(attempts)
    .where(and(isNull(attempts.supersededAt), isNull(attempts.evidenceCleanupQueuedAt), or(
      eq(attempts.status, "pending"),
      and(eq(attempts.status, "inconclusive"), inArray(attempts.failureReason, [...stripeReopens])),
    )))
    .orderBy(attempts.createdAt).limit(100);
  let answered = 0;
  for (let index = 0; index < open.length; index += 10) {
    const results = await Promise.allSettled(open.slice(index, index + 10).map(refreshHostedIdentity));
    answered += results.filter(result => result.status === "fulfilled" && result.value).length;
  }
  return answered;
}
