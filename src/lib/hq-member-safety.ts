import { and, eq, gt, inArray, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { hqMemberSafetyFlags as flags, users } from "@/db/schema";
import { withPostOwnerLock, type Tx } from "./post-limits";
import { canRetainSafetyReason, protectedSafetyIdentifiers, safetyFlagMonths, safetyMatchingKey, type SafetyReason } from "./hq-safety-policy";
import { Refusal } from "./refusal";

export class HqMemberError extends Refusal {
  constructor(message: string, readonly status = 409) { super(message); }
}

export async function assertHqMemberTarget(tx: Tx, target: string, actor: string) {
  const [row] = await tx.execute<{ staff: boolean }>(sql`SELECT
    (is_admin OR EXISTS (SELECT 1 FROM hq_accounts WHERE user_id = users.id)) AS staff
    FROM users WHERE id = ${target} FOR UPDATE`);
  if (!row) throw new HqMemberError("Member not found.", 404);
  if (row.staff || target === actor) throw new HqMemberError("HQ staff accounts are protected.", 403);
}

type SafetyInput = { reason: SafetyReason; context: string };

export async function auditMemberSafety(tx: Tx, actor: string, action: string, flag: string | null = null) {
  await tx.execute(sql`INSERT INTO hq_audit (actor_id, action, target) VALUES (${actor}, ${action}, ${flag})`);
}

export async function saveMemberSafetyFlag(memberId: string, actor: string, input: SafetyInput) {
  if (!input.context.trim()) throw new HqMemberError("Document why this safety flag is needed.", 400);
  return withPostOwnerLock(memberId, async tx => {
    await assertHqMemberTarget(tx, memberId, actor);
    const [existing] = await tx.select().from(flags).where(eq(flags.memberId, memberId)).for("update");
    const now = new Date();
    if (existing && existing.expiresAt <= now) await tx.delete(flags).where(eq(flags.id, existing.id));
    const active = existing && existing.expiresAt > now ? existing : null;
    const [row] = active
      ? await tx.update(flags).set({ ...input, expiresAt: sql`least(${flags.expiresAt}, ${flags.createdAt} + ${safetyFlagMonths(input.reason)} * interval '1 month')` })
          .where(eq(flags.id, active.id)).returning({ id: flags.id })
      : await tx.insert(flags).values({ ...input, memberId, actorId: actor, expiresAt: sql`now() + ${safetyFlagMonths(input.reason)} * interval '1 month'` })
          .returning({ id: flags.id });
    await auditMemberSafety(tx, actor, active ? "safety-flag-corrected" : "safety-flag-created", row.id);
  });
}

export async function changeRetainedSafetyFlag(id: string, actor: string, input?: SafetyInput) {
  await getDb().transaction(async tx => {
    const condition = and(eq(flags.id, id), isNotNull(flags.retainedAt), gt(flags.expiresAt, sql`now()`));
    const [row] = input
      ? await tx.update(flags).set({ ...input, expiresAt: sql`least(${flags.expiresAt}, ${flags.createdAt} + ${safetyFlagMonths(input.reason)} * interval '1 month')` })
          .where(condition).returning({ id: flags.id })
      : await tx.delete(flags).where(condition).returning({ id: flags.id });
    if (!row) throw new HqMemberError("This flag has already been removed or has expired.");
    await auditMemberSafety(tx, actor, input ? "safety-flag-corrected" : "safety-flag-removed", id);
  });
}

export async function removeMemberSafetyFlag(memberId: string, actor: string) {
  await withPostOwnerLock(memberId, async tx => {
    await assertHqMemberTarget(tx, memberId, actor);
    const [row] = await tx.delete(flags).where(eq(flags.memberId, memberId)).returning({ id: flags.id });
    if (!row) throw new HqMemberError("This flag has already been removed.");
    await auditMemberSafety(tx, actor, "safety-flag-removed", row.id);
  });
}

/** Run under the deletion transaction before the member and their linked data are deleted. */
export async function retainSafetyFlagForDeletion(tx: Tx, memberId: string, actor: string, input: SafetyInput) {
  const key = safetyMatchingKey();
  if (!key || !canRetainSafetyReason(input.reason) || !input.context.trim()) {
    throw new HqMemberError("Choose a qualifying reason and document why a retained safety flag is necessary.");
  }
  const [person] = await tx.select().from(users).where(eq(users.id, memberId));
  const identifiers = protectedSafetyIdentifiers(person, key);
  if (!identifiers.telegramDigest && !identifiers.emailDigest) throw new HqMemberError("This account has no verified identifier suitable for matching.");
  const [prior] = await tx.delete(flags).where(eq(flags.memberId, memberId)).returning();
  if (prior && prior.expiresAt <= new Date()) throw new HqMemberError("The previous flag has expired. Review it before making a new retention decision.");
  const createdAt = prior?.createdAt;
  const [row] = await tx.insert(flags).values({
    ...identifiers, ...input, actorId: actor, retainedAt: new Date(), createdAt,
    expiresAt: prior
      ? sql`least(${prior.expiresAt.toISOString()}::timestamptz, ${prior.createdAt.toISOString()}::timestamptz + ${safetyFlagMonths(input.reason)} * interval '1 month')`
      : sql`now() + ${safetyFlagMonths(input.reason)} * interval '1 month'`,
  }).returning({ id: flags.id });
  if (prior) await auditMemberSafety(tx, actor, "safety-flag-replaced", prior.id);
  await auditMemberSafety(tx, actor, "safety-flag-retained", row.id);
}

export function listHqSafetyFlags() {
  return getDb().select({
    id: flags.id, memberId: flags.memberId, reason: flags.reason, context: flags.context,
    actorId: flags.actorId, createdAt: flags.createdAt, retainedAt: flags.retainedAt, expiresAt: flags.expiresAt,
  }).from(flags).where(gt(flags.expiresAt, sql`now()`));
}

/** Returns the matched field, never the protected identifier itself. */
export async function matchHqSafetyFlags(applicantIds: string[]) {
  const key = safetyMatchingKey();
  if (!key || applicantIds.length === 0) return [];
  const applicants = await getDb().select({
    id: users.id, telegramId: users.telegramId, accountEmail: users.accountEmail,
    accountEmailVerifiedAt: users.accountEmailVerifiedAt, email: users.email, emailVerified: users.emailVerified,
  }).from(users).where(and(inArray(users.id, applicantIds), isNotNull(users.joinRequestedAt)));
  const lookups = applicants.map(person => ({ id: person.id, ...protectedSafetyIdentifiers(person, key) }));
  const telegram = lookups.flatMap(row => row.telegramDigest ? [row.telegramDigest] : []);
  const email = lookups.flatMap(row => row.emailDigest ? [row.emailDigest] : []);
  if (!telegram.length && !email.length) return [];
  const results = await getDb().select().from(flags).where(and(
    isNull(flags.memberId), isNotNull(flags.retainedAt), gt(flags.expiresAt, sql`now()`),
    or(inArray(flags.telegramDigest, telegram), inArray(flags.emailDigest, email)),
  ));
  const byTelegram = new Map<string, typeof results>();
  const byEmail = new Map<string, typeof results>();
  for (const result of results) {
    if (result.telegramDigest) byTelegram.set(result.telegramDigest, [...(byTelegram.get(result.telegramDigest) ?? []), result]);
    if (result.emailDigest) byEmail.set(result.emailDigest, [...(byEmail.get(result.emailDigest) ?? []), result]);
  }
  return lookups.flatMap(row => {
    const telegramMatches = row.telegramDigest ? byTelegram.get(row.telegramDigest) ?? [] : [];
    const emailMatches = row.emailDigest ? byEmail.get(row.emailDigest) ?? [] : [];
    return [...new Set([...telegramMatches, ...emailMatches])].map(flag => ({
      applicantId: row.id, flagId: flag.id, reason: flag.reason,
      retainedAt: flag.retainedAt, context: flag.context, actorId: flag.actorId,
      telegram: telegramMatches.includes(flag), email: emailMatches.includes(flag),
    }));
  });
}

export async function expireHqSafetyFlags() {
  return getDb().transaction(async tx => {
    const expired = await tx.delete(flags).where(lte(flags.expiresAt, sql`now()`)).returning({ id: flags.id });
    if (expired.length) await auditMemberSafety(tx, "system", "safety-flags-expired");
    return expired.length;
  });
}
