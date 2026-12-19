import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { identityProviderAttempts, identitySandboxRequests, identitySandboxRouting, users } from "@/db/schema";
import { currentHostedIdentityAttempt, queueSandboxEvidence, type IdentityTransaction } from "./identity-provider";
import { diditSandboxConfig } from "./didit-sandbox";
import { canSubmitIdentity } from "./onboarding-progress";
import { diditProvider, stripeIdentityProvider, type HostedIdentityProvider } from "./hosted-identity-policy";
import { stripeIdentitySandboxConfig } from "./stripe-identity-sandbox";

type Attempt = typeof identityProviderAttempts.$inferSelect;
type Request = typeof identitySandboxRequests.$inferSelect;
type RoutingExecutor = Pick<IdentityTransaction, "query">;

export async function sandboxIdentityPrimary(db: RoutingExecutor = getDb()): Promise<HostedIdentityProvider> {
  if (process.env.IDENTITY_SANDBOX_ALLOW_STRIPE_PRIMARY !== "true") return diditProvider;
  const setting = await db.query.identitySandboxRouting.findFirst({ where: eq(identitySandboxRouting.id, 1) });
  return setting?.primaryProvider ?? diditProvider;
}

export function identitySandboxTester(userId: string) {
  return diditSandboxConfig()?.testers.has(userId) === true || stripeIdentitySandboxConfig()?.testers.has(userId) === true;
}

async function requested(userId: string, db: RoutingExecutor = getDb()) {
  return db.query.identitySandboxRequests.findFirst({ where: eq(identitySandboxRequests.userId, userId) });
}

async function canStartStripe(db: RoutingExecutor, userId: string, current?: Attempt, request?: Request) {
  const stripe = stripeIdentitySandboxConfig();
  if (!stripe?.startEnabled || !stripe.testers.has(userId) || request?.manualRequestedAt) return false;
  if (current?.provider === stripeIdentityProvider) return true;
  if (current) return current.provider === diditProvider && !!current.evidenceCleanupCompletedAt
    && current.status !== "verified" && request?.fallbackAttemptId === current.id && !!request.fallbackReason;
  return (request?.fallbackReason === "technical" && !request.fallbackAttemptId)
    || await sandboxIdentityPrimary(db) === stripeIdentityProvider
    || (!diditSandboxConfig()?.testers.has(userId) && process.env.STRIPE_IDENTITY_SANDBOX_STANDALONE === "true");
}

export async function stripeIdentityAllowed(tx: IdentityTransaction, userId: string, current?: Attempt) {
  return canStartStripe(tx, userId, current, await requested(userId, tx));
}

export async function diditIdentityAllowed(tx: IdentityTransaction, userId: string, current?: Attempt) {
  if (current?.provider === stripeIdentityProvider) return false;
  const request = await requested(userId, tx);
  if (request?.fallbackReason && request.fallbackAttemptId === (current?.id ?? null)) return false;
  return !!current || await sandboxIdentityPrimary(tx) === diditProvider;
}

export async function identitySandboxChoices(userId: string) {
  const [attempt, request] = await Promise.all([currentHostedIdentityAttempt(userId), requested(userId)]);
  const stripe = await canStartStripe(getDb(), userId, attempt, request);
  const didit = diditSandboxConfig()?.testers.has(userId) === true && !request?.manualRequestedAt
    && attempt?.provider !== stripeIdentityProvider && !(request?.fallbackReason && request.fallbackAttemptId === (attempt?.id ?? null))
    && (!!attempt || await sandboxIdentityPrimary() === diditProvider);
  return { attempt, request, stripe, didit };
}

export async function requestSandboxManualReview(userId: string, actor = userId) {
  if (!identitySandboxTester(userId)) return false;
  return getDb().transaction(async tx => {
    const [user] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
    if (!user || !canSubmitIdentity(user) || user.idCheckStatus === "verified") return false;
    const [current] = await tx.select().from(identityProviderAttempts)
      .where(and(eq(identityProviderAttempts.userId, userId), isNull(identityProviderAttempts.supersededAt))).for("update");
    if (current?.status === "verified") return false;
    const now = new Date();
    const [saved] = await tx.insert(identitySandboxRequests).values({ userId, manualRequestedAt: now })
      .onConflictDoUpdate({ target: identitySandboxRequests.userId, set: { manualRequestedAt: now },
        setWhere: isNull(identitySandboxRequests.manualRequestedAt) }).returning();
    if (!saved) return true;
    if (current) await queueSandboxEvidence(tx, current.id, now);
    await tx.execute(sql`INSERT INTO hq_audit (actor_id, action, target, reason)
      VALUES (${actor}, 'sandbox-manual-verification-requested', ${userId}, ${actor === userId ? 'applicant-request' : 'hq-request'})`);
    return true;
  });
}

export async function authoriseStripeFallback(userId: string, actor: string, reason: "technical" | "unsupported-document") {
  const config = stripeIdentitySandboxConfig();
  if (!config?.startEnabled || !config.testers.has(userId)) return false;
  return getDb().transaction(async tx => {
    const [user] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
    if (!user || !canSubmitIdentity(user) || user.idCheckStatus === "verified" || user.idCheckStatus === "submitted") return false;
    const [current] = await tx.select().from(identityProviderAttempts)
      .where(and(eq(identityProviderAttempts.userId, userId), isNull(identityProviderAttempts.supersededAt))).for("update");
    if (!current || current.provider !== diditProvider || current.status === "verified" || (await requested(userId, tx))?.manualRequestedAt) return false;
    const fallback = { fallbackReason: reason, fallbackAttemptId: current.id };
    await tx.insert(identitySandboxRequests).values({ userId, ...fallback })
      .onConflictDoUpdate({ target: identitySandboxRequests.userId, set: fallback });
    await queueSandboxEvidence(tx, current.id, new Date());
    await tx.execute(sql`INSERT INTO hq_audit (actor_id, action, target, reason)
      VALUES (${actor}, 'sandbox-alternative-authorised', ${userId}, ${reason})`);
    return true;
  });
}

export async function setSandboxProviderOrder(actor: string, primaryProvider: HostedIdentityProvider) {
  const stripe = stripeIdentitySandboxConfig();
  if (!stripe?.startEnabled || !diditSandboxConfig() || process.env.IDENTITY_SANDBOX_ALLOW_STRIPE_PRIMARY !== "true") return false;
  return getDb().transaction(async tx => {
    await tx.insert(identitySandboxRouting).values({ id: 1, primaryProvider })
      .onConflictDoUpdate({ target: identitySandboxRouting.id, set: { primaryProvider } });
    await tx.execute(sql`INSERT INTO hq_audit (actor_id, action, target, reason)
      VALUES (${actor}, 'sandbox-provider-order-changed', 'identity', ${primaryProvider})`);
    return true;
  });
}


/** Authorise a first alternate attempt only after Didit explicitly refused the create operation. */
export async function allowStripeAfterDiditRefusal(userId: string) {
  const stripe = stripeIdentitySandboxConfig();
  if (!stripe?.startEnabled || !stripe.testers.has(userId)) return false;
  return getDb().transaction(async tx => {
    const [user] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
    if (!user || !canSubmitIdentity(user) || user.idCheckStatus === "submitted" || user.idCheckStatus === "verified") return false;
    const existing = await tx.query.identityProviderAttempts.findFirst({ where: eq(identityProviderAttempts.userId, userId) });
    if (existing || await requested(userId, tx)) return false;
    await tx.insert(identitySandboxRequests).values({ userId, fallbackReason: "technical" });
    await tx.execute(sql`INSERT INTO hq_audit (actor_id, action, target, reason)
      VALUES ('system', 'sandbox-alternative-authorised', ${userId}, 'didit-create-refused')`);
    return true;
  });
}
