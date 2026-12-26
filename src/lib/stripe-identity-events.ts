import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { identityProviderAttempts } from "@/db/schema";
import { finishHostedEvidenceCleanup, recordIdentityProviderEvent } from "./identity-provider";
import { stripeIdentityProvider } from "./hosted-identity-policy";
import { normaliseStripeIdentity, retrieveStripeIdentity, stripeIdentitySandboxConfig } from "./stripe-identity-sandbox";

type Config = NonNullable<ReturnType<typeof stripeIdentitySandboxConfig>>;

export async function syncStripeIdentity(config: Config, sessionId: string, eventRef: string) {
  const attempt = await getDb().query.identityProviderAttempts.findFirst({
    columns: { id: true },
    where: and(eq(identityProviderAttempts.provider, stripeIdentityProvider),
      eq(identityProviderAttempts.providerApplicationId, config.scope), eq(identityProviderAttempts.sessionRef, sessionId)),
  });
  const task = !attempt && await getDb().query.deletionCleanup.findFirst({
    columns: { id: true }, where: (entry, { eq, and, isNull }) => and(eq(entry.kind, "stripe_identity_sandbox"),
      eq(entry.ref, `${config.scope}:${sessionId}`), isNull(entry.doneAt)),
  });
  if (!attempt && !task) return "unknown";
  // Read only the current session status. Delivery payloads can arrive out of order.
  const observedAt = new Date();
  const session = await retrieveStripeIdentity(config, sessionId);
  if (session.redaction?.status === "redacted") {
    await finishHostedEvidenceCleanup("stripe_identity_sandbox", `${config.scope}:${sessionId}`);
    return "redacted";
  }
  return recordIdentityProviderEvent({ provider: stripeIdentityProvider, applicationId: config.scope,
    sessionRef: sessionId, eventRef, observedAt, ...normaliseStripeIdentity(session) });
}
