import { and, eq, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, getServiceDb } from "@/db";
import { identityProviderAttempts as attempts, identityProviderEvents as events, deletionCleanup, identitySandboxRequests, users } from "@/db/schema";
import { awaitsHumanReview, diditProvider, stripeIdentityProvider, hostedIdentityProviders, failureReasons } from "./hosted-identity-policy";
import { accountEmailNeeded, canSubmitIdentity } from "./onboarding-progress";
import { countIdentityCheck, identityCheckOpen, identityChecksLeft, newIdentityCheckAllowed } from "./identity-check-limits";

const providerName = z.string().regex(/^[a-z][a-z0-9-]{0,31}$/);
const opaqueRef = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const status = z.enum(["pending", "verified", "inconclusive", "expired"]);
const session = z.object({ provider: providerName, sessionRef: opaqueRef });
const providerEvent = session.extend({ eventRef: opaqueRef, status, applicationId: z.string().uuid().optional(), failureReason: failureReasons.optional(), observedAt: z.date().optional() });

export type IdentityTransaction = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

export async function queueSandboxEvidence(tx: IdentityTransaction, attemptId: string, now: Date) {
  const [attempt] = await tx.update(attempts).set({ evidenceCleanupQueuedAt: now })
    .where(and(eq(attempts.id, attemptId), inArray(attempts.provider, hostedIdentityProviders.slice()), isNull(attempts.evidenceCleanupQueuedAt)))
    .returning({ ref: attempts.sessionRef, applicationId: attempts.providerApplicationId, provider: attempts.provider });
  if (!attempt?.applicationId) return null;
  const [task] = await tx.insert(deletionCleanup).values({ kind: attempt.provider === stripeIdentityProvider ? "stripe_identity_sandbox" : "didit_sandbox", ref: `${attempt.applicationId}:${attempt.ref}` })
    .returning({ id: deletionCleanup.id });
  return task.id;
}

export async function queueSandboxAccountCleanup(tx: IdentityTransaction, userId: string, now = new Date(), providers: readonly string[] = hostedIdentityProviders) {
  const rows = await tx.select({ id: attempts.id }).from(attempts)
    .where(and(eq(attempts.userId, userId), inArray(attempts.provider, [...providers]), isNull(attempts.evidenceCleanupQueuedAt)));
  const ids = await Promise.all(rows.map(row => queueSandboxEvidence(tx, row.id, now)));
  return ids.filter((id): id is number => id !== null);
}

export async function queueAgedSandboxEvidence(now = new Date()) {
  // Keep the Didit schedule. Request Stripe redaction earlier because it completes asynchronously.
  const due = new Date(now.getTime() - 6 * 86_400_000);
  const stripeDue = new Date(now.getTime() - 2 * 86_400_000);
  return getDb().transaction(async tx => {
    const rows = await tx.select({ id: attempts.id }).from(attempts)
      .where(and(isNull(attempts.evidenceCleanupQueuedAt), or(
        and(eq(attempts.provider, diditProvider), lte(attempts.createdAt, due)),
        and(eq(attempts.provider, stripeIdentityProvider), lte(attempts.createdAt, stripeDue)),
      )))
      .limit(200);
    const queued = await Promise.all(rows.map(row => queueSandboxEvidence(tx, row.id, now)));
    return queued.filter(id => id !== null).length;
  });
}

export async function withdrawSandboxEvidence(userId: string, now = new Date()) {
  return getDb().transaction(async tx => {
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
    const [current] = await tx.select().from(attempts).where(and(eq(attempts.userId, userId),
      eq(attempts.provider, diditProvider), isNull(attempts.supersededAt))).for("update");
    if (!current) return [];
    const ids = await queueSandboxAccountCleanup(tx, userId, now, [diditProvider]);
    await tx.update(attempts).set({ status: "expired", failureReason: null, resolvedAt: now }).where(eq(attempts.id, current.id));
    return ids;
  });
}

const reviewReasons = z.enum(["provider-result-verified", "more-evidence-needed", "technical-retry"]);

export async function recordSandboxIdentityReview(userId: string, actor: string, rawReason: string) {
  const reason = reviewReasons.safeParse(rawReason);
  if (!reason.success) return null;
  return getDb().transaction(async tx => {
    const [current] = await tx.select().from(attempts).where(and(eq(attempts.userId, userId),
      eq(attempts.provider, diditProvider), isNull(attempts.supersededAt))).for("update");
    if (!current) return null;
    const verified = reason.data === "provider-result-verified";
    if (verified ? current.status !== "verified" : current.status === "verified") return null;
    if (!verified) await tx.update(attempts).set({ status: "inconclusive", failureReason: null, resolvedAt: new Date() }).where(eq(attempts.id, current.id));
    const task = await queueSandboxEvidence(tx, current.id, new Date());
    await tx.execute(sql`INSERT INTO hq_audit (actor_id, action, target, reason)
      VALUES (${actor}, 'sandbox-identity-reviewed', ${userId}, ${reason.data})`);
    return { task };
  });
}

export type ProviderIdentityStatus = z.infer<typeof status>;

/** Called by a server adapter with a hosted session reference. No browser return or raw evidence is accepted. */
export async function registerIdentityAttempt(userId: string, input: z.infer<typeof session>, expiresAt: Date, now = new Date()) {
  const identity = session.parse(input);
  if (!Number.isFinite(expiresAt.getTime()) || expiresAt <= now) return null;
  return getDb().transaction(async tx => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${identity.provider + ":" + identity.sessionRef}, 0))`);
    const [user] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
    if (!user || !canSubmitIdentity(user) || user.idCheckStatus === "verified") return null;
    const [current] = await tx.select().from(attempts)
      .where(and(eq(attempts.userId, userId), isNull(attempts.supersededAt))).for("update");
    const [existing] = await tx.select().from(attempts)
      .where(and(eq(attempts.provider, identity.provider), eq(attempts.sessionRef, identity.sessionRef)));
    if (existing) return existing.id === current?.id && existing.expiresAt > now ? existing.id : null;
    if (current?.status === "verified" || (current?.status === "pending" && current.expiresAt > now)) return null;
    if (current) await tx.update(attempts).set({ supersededAt: now }).where(eq(attempts.id, current.id));
    const [next] = await tx.insert(attempts).values({ ...identity, userId, createdAt: now, expiresAt }).returning({ id: attempts.id });
    return next.id;
  });
}

/**
 * Serialize the check and remote create per applicant. The bounded callback uses a stable,
 * opaque retry key for the same attempt generation and never persists a hosted bearer URL.
 */
export async function startHostedIdentityAttempt(
  userId: string, provider: string, applicationId: string,
  create: (key: string, reuse?: string) => Promise<{ sessionRef: string; hosted: URL; expiresAt: Date } | null>,
  authorise?: (tx: IdentityTransaction, current: typeof attempts.$inferSelect | undefined) => Promise<boolean>,
) {
  providerName.parse(provider);
  return getServiceDb().transaction(async tx => {
    const [user] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
    if (!user || !canSubmitIdentity(user) || user.idCheckStatus === "verified" || user.idCheckStatus === "submitted") return null;
    let [current] = await tx.select().from(attempts)
      .where(and(eq(attempts.userId, userId), isNull(attempts.supersededAt))).for("update");
    const now = new Date();
    const routing = await tx.query.identitySandboxRequests.findFirst({ where: eq(identitySandboxRequests.userId, userId) });
    if (routing?.manualRequestedAt || current?.status === "verified"
      || (current?.provider === provider && awaitsHumanReview(current))) return null;
    // Before switching provider, so a limit leaves everything as it was.
    const continuing = current?.provider === provider && identityCheckOpen(current, now);
    if (!continuing && !newIdentityCheckAllowed(await identityChecksLeft(tx, userId, now), provider)) return null;
    if (authorise) {
      if (!await authorise(tx, current)) return null;
      // Switching provider closes the current attempt.
      [current] = await tx.select().from(attempts)
        .where(and(eq(attempts.userId, userId), isNull(attempts.supersededAt)));
    }
    const resumable = !!current && current.expiresAt > now && !current.evidenceCleanupQueuedAt &&
      (current.status === "pending" || (current.provider === stripeIdentityProvider && current.status === "inconclusive" &&
        (current.failureReason === "retryable" || current.failureReason === "unsupported-document")));
    if (resumable && (current.provider !== provider || current.providerApplicationId !== applicationId || !current.hostedStartKey)) return null;
    const startKey = resumable ? current.hostedStartKey : current?.id ?? "first";
    // An expired check starts over at once. Its documents are deleted in the background.
    if (current?.provider === stripeIdentityProvider && (!resumable || current.provider !== provider)
      && current.expiresAt > now && !current.evidenceCleanupCompletedAt && current.failureReason !== "cancelled") return null;
    const session = await create(`sandbox:${userId}:${user.createdAt.toISOString()}:${startKey}`, resumable ? current.sessionRef : undefined);
    if (!session) return null;
    if (resumable) {
      if (current.sessionRef === session.sessionRef) {
        if (current.status === "inconclusive") {
          await tx.update(attempts).set({ hostedRetries: sql`${attempts.hostedRetries} + 1` }).where(eq(attempts.id, current.id));
          await countIdentityCheck(tx, provider, now);
        }
        return session.hosted;
      }
      // A workflow republish may defeat vendor reuse. Queue the unexpected session and leave the original intact.
      await tx.insert(deletionCleanup).values({ kind: provider === stripeIdentityProvider ? "stripe_identity_sandbox" : "didit_sandbox", ref: `${applicationId}:${session.sessionRef}` });
      return null;
    }
    opaqueRef.parse(session.sessionRef);
    if (session.expiresAt <= now) return null;
    if (current) {
      await tx.update(attempts).set({ supersededAt: now }).where(eq(attempts.id, current.id));
      await queueSandboxEvidence(tx, current.id, now);
    }
    await tx.insert(attempts).values({ provider, userId, sessionRef: session.sessionRef, providerApplicationId: applicationId, hostedStartKey: startKey, createdAt: now, expiresAt: session.expiresAt });
    await countIdentityCheck(tx, provider, now);
    return session.hosted;
  });
}

/**
 * A provider pass settles the identity check only. An applicant stays pending until the team
 * approves the account (approveCheckedApplication). Existing members keep the approval they had.
 */
async function markIdentityVerified(tx: IdentityTransaction, userId: string, provider: string, now: Date) {
  const [person] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
  if (!person || person.idCheckStatus === "verified" || !canSubmitIdentity(person)) return null;
  const member = person.memberStatus === "member";
  const submittedAt = person.joinRequestedAt ?? (member ? null : now);
  await tx.update(users).set({
    idCheckStatus: "verified", idCheckedAt: now, idCheckedById: null, updatedAt: now,
    idVerificationMethod: provider === stripeIdentityProvider ? "stripe" : "didit",
    ...(submittedAt ? { joinRequestedAt: submittedAt } : {}),
    ...(member && person.communityActivationRequired ? { communityApprovedAt: person.communityApprovedAt ?? now } : {}),
    ...(member && !person.communityActivationRequired && !accountEmailNeeded(person)
      ? { onboardingCompletedAt: person.onboardingCompletedAt ?? now } : {}),
  }).where(eq(users.id, userId));
  return { userId, member };
}

/** Tell the person their application is with the team, or that they're in if they already were a member. */
async function announceIdentityVerified(result: { userId: string; member: boolean } | null) {
  if (!result) return;
  try {
    const { onApplicationSubmitted, onMemberApproved } = await import("./bot");
    await (result.member ? onMemberApproved(result.userId) : onApplicationSubmitted(result.userId));
  } catch {
    console.warn("Could not send the identity check notification.");
  }
}

/** Checks that passed before a pass counted as the identity check are settled when the person returns. */
export async function settleVerifiedIdentity(userId: string) {
  const result = await getDb().transaction(async tx => {
    const [person] = await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
    const [current] = await tx.select().from(attempts).where(and(eq(attempts.userId, userId), isNull(attempts.supersededAt)));
    return person && current?.status === "verified" ? markIdentityVerified(tx, userId, current.provider, new Date()) : null;
  });
  await announceIdentityVerified(result);
  return result !== null;
}

/** Only an authenticated adapter may call this. A pass verifies the identity; account approval stays with the team. */
export async function recordIdentityProviderEvent(input: z.infer<typeof providerEvent>, receivedAt = new Date()) {
  const event = providerEvent.parse(input);
  let passed: Awaited<ReturnType<typeof markIdentityVerified>> = null;
  let verifiedUser: string | null = null;
  const outcome = await getDb().transaction(async tx => {
    const [owner] = await tx.select({ userId: attempts.userId }).from(attempts)
      .where(and(eq(attempts.provider, event.provider), eq(attempts.sessionRef, event.sessionRef)));
    // Lock the person before the attempt, in the same order as starting a check.
    if (owner) await tx.select({ id: users.id }).from(users).where(eq(users.id, owner.userId)).for("update");
    const [attempt] = await tx.select().from(attempts)
      .where(and(eq(attempts.provider, event.provider), eq(attempts.sessionRef, event.sessionRef))).for("update");
    if (!attempt || (attempt.providerApplicationId && attempt.providerApplicationId !== event.applicationId)) return "unknown" as const;
    const [inserted] = await tx.insert(events).values({
      attemptId: attempt.id, eventRef: event.eventRef, status: event.status, receivedAt,
    }).onConflictDoNothing().returning({ eventRef: events.eventRef });
    if (!inserted) return "duplicate" as const;
    if (attempt.supersededAt || attempt.evidenceCleanupQueuedAt || attempt.status === "verified") return "recorded" as const;
    // observedAt means we asked the provider ourselves, so a check finished just in time still counts when we hear late.
    const finished = event.status === "verified" || event.failureReason === "human-review";
    if (attempt.expiresAt <= receivedAt && !(event.observedAt && finished)) return "recorded" as const;
    if (event.observedAt) {
      if (attempt.providerObservedAt && attempt.providerObservedAt > event.observedAt) return "recorded" as const;
      if (event.provider === stripeIdentityProvider && attempt.status === "expired") return "recorded" as const;
    } else if (event.provider === stripeIdentityProvider || attempt.status !== "pending" || event.status === "pending") {
      return "recorded" as const;
    }
    await tx.update(attempts).set({ status: event.status, resolvedAt: event.status === "pending" ? null : receivedAt,
      failureReason: event.failureReason ?? null, providerObservedAt: event.observedAt }).where(eq(attempts.id, attempt.id));
    if (event.status === "verified") {
      verifiedUser = attempt.userId;
      passed = await markIdentityVerified(tx, attempt.userId, event.provider, receivedAt);
    }
    return "applied" as const;
  });
  if (outcome === "applied" && event.status === "verified" && verifiedUser) {
    const { captureIdentityCode } = await import("./identity-code");
    await captureIdentityCode(verifiedUser, true);
  }
  await announceIdentityVerified(passed);
  return outcome;
}

export async function currentIdentityProviderStatuses(userIds: string[], now = new Date()) {
  if (!userIds.length) return new Map<string, ProviderIdentityStatus>();
  const rows = await getDb().select({
    userId: attempts.userId, status: attempts.status, expiresAt: attempts.expiresAt,
  }).from(attempts).where(and(inArray(attempts.userId, userIds), isNull(attempts.supersededAt)));
  return new Map(rows.map(row => [row.userId, row.status === "pending" && row.expiresAt <= now ? "expired" : row.status] as const));
}

export async function currentIdentityProviderStatus(userId: string, now = new Date()): Promise<ProviderIdentityStatus | null> {
  return (await currentIdentityProviderStatuses([userId], now)).get(userId) ?? null;
}

export async function finishHostedEvidenceCleanup(kind: "didit_sandbox" | "stripe_identity_sandbox", ref: string, now = new Date()) {
  const [scope, sessionRef] = ref.split(":");
  if (!scope || !sessionRef) return;
  await getDb().transaction(async tx => {
    const provider = kind === "didit_sandbox" ? diditProvider : stripeIdentityProvider;
    await tx.update(attempts).set({
      evidenceCleanupCompletedAt: now,
      evidenceCleanupQueuedAt: sql`coalesce(${attempts.evidenceCleanupQueuedAt}, ${now.toISOString()}::timestamptz)`,
      ...(provider === stripeIdentityProvider ? { sessionRef: sql`'redacted-' || ${attempts.id}::text` } : {}),
    }).where(and(eq(attempts.provider, provider), eq(attempts.providerApplicationId, scope), eq(attempts.sessionRef, sessionRef)));
    await tx.update(deletionCleanup).set({ doneAt: now, lastError: null, ref: "" })
      .where(and(eq(deletionCleanup.kind, kind), eq(deletionCleanup.ref, ref), isNull(deletionCleanup.doneAt)));
  });
}

export async function currentHostedIdentityAttempt(userId: string, db: Pick<IdentityTransaction, "query"> = getDb()) {
  return db.query.identityProviderAttempts.findFirst({
    where: and(eq(attempts.userId, userId), isNull(attempts.supersededAt)),
  });
}
