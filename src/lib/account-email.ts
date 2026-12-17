import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { accountEmailChallenges, users, type User } from "@/db/schema";
import { sendAccountVerificationEmail } from "./billing-email";
import { eligibleForActivation, launchWaiverAt } from "./community-activation-policy";
import { hasAcceptedOnboarding } from "./onboarding-progress";
import { siteUrl } from "./bot";

export const accountEmailInput = z.string().trim().toLowerCase().pipe(z.email().max(254))
  .refine(email => !email.endsWith(".invalid"), "Enter an email address that can receive messages.");

export async function pendingAccountEmail(userId: string) {
  const [challenge] = await getDb().select({ email: accountEmailChallenges.email }).from(accountEmailChallenges)
    .where(eq(accountEmailChallenges.userId, userId));
  return challenge?.email;
}

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function prepareAccountEmail(tx: Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0],
  user: Pick<User, "id" | "accountEmail" | "accountEmailVerifiedAt">, email: string) {
  if (user.accountEmail === email && user.accountEmailVerifiedAt) return { status: "verified" } as const;
  const [occupied] = await tx.select({ id: users.id }).from(users).where(and(ne(users.id, user.id), or(
    eq(users.accountEmail, email), and(eq(users.emailVerified, true), sql`lower(${users.email}) = ${email}`),
  ))).limit(1);
  if (occupied) return { status: "unavailable" } as const;
  const [previous] = await tx.select().from(accountEmailChallenges).where(eq(accountEmailChallenges.userId, user.id));
  const now = new Date();
  if (previous && now.getTime() - previous.issuedAt.getTime() < 60_000) {
    return { status: previous.email === email ? "pending" : "wait" } as const;
  }
  const token = randomBytes(32).toString("base64url");
  const values = { email, tokenHash: hash(token), issuedAt: now, expiresAt: new Date(now.getTime() + 30 * 60_000) };
  await tx.insert(accountEmailChallenges).values({ userId: user.id, ...values })
    .onConflictDoUpdate({ target: accountEmailChallenges.userId, set: values });
  return { status: "send", email, token } as const;
}

export function requestAccountEmail(userId: string, email: string) {
  return getDb().transaction(async tx => {
    const [user] = await tx.select().from(users).where(eq(users.id, userId)).for("update");
    if (!user || user.isBanned) return { status: "unavailable" } as const;
    return prepareAccountEmail(tx, user, email);
  });
}

export async function sendAccountEmailLink(email: string, token: string, de: boolean) {
  const url = siteUrl(`/account-email/confirm?token=${encodeURIComponent(token)}${de ? "&lang=de" : ""}`);
  return sendAccountVerificationEmail(`verify-account:${hash(token)}`, email,
    de ? "Bestätige deine SimbaCasa-E-Mail-Adresse" : "Confirm your SimbaCasa email address",
    de ? `Bestätige deine E-Mail-Adresse über diesen Link. Er gilt 30 Minuten.\n\n${url}`
      : `Confirm your email address using this link. It expires in 30 minutes.\n\n${url}`,
    { scenario: "verify-email", locale: de ? "de" : "en", actionUrl: url });
}

export async function verifyAccountEmail(token: string, onVerified?: (userId: string) => void) {
  if (!/^[\w-]{43}$/.test(token)) return false;
  const tokenHash = hash(token);
  try {
    const verifiedUser = await getDb().transaction(async tx => {
      const now = new Date();
      const [candidate] = await tx.select().from(accountEmailChallenges).where(eq(accountEmailChallenges.tokenHash, tokenHash));
      if (!candidate) return false;
      const [user] = await tx.select().from(users).where(eq(users.id, candidate.userId)).for("update");
      if (!user || user.isBanned) return false;
      const [challenge] = await tx.delete(accountEmailChallenges).where(and(
        eq(accountEmailChallenges.tokenHash, tokenHash), gt(accountEmailChallenges.expiresAt, now),
      )).returning();
      if (!challenge) return false;
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${"account-email:" + challenge.email}, 0))`);
      const [occupied] = await tx.select({ id: users.id }).from(users).where(and(ne(users.id, user.id), or(
        eq(users.accountEmail, challenge.email), and(eq(users.emailVerified, true), sql`lower(${users.email}) = ${challenge.email}`),
      ))).limit(1);
      if (occupied) return false;
      const complete = user.memberStatus === "member" && user.idCheckStatus === "verified" && hasAcceptedOnboarding(user);
      const waiver = complete && eligibleForActivation({ ...user, accountEmailVerifiedAt: now }) ? launchWaiverAt(user) : null;
      await tx.update(users).set({
        ...(waiver ? { communityLaunchWaivedAt: waiver, communityActivatedAt: now } : {}),
        accountEmail: challenge.email, accountEmailVerifiedAt: now,
        ...(complete && (!user.communityActivationRequired || user.communityActivatedAt || waiver) && !user.onboardingCompletedAt
          ? { onboardingCompletedAt: now } : {}),
      }).where(eq(users.id, user.id));
      return user.id;
    });
    if (verifiedUser) onVerified?.(verifiedUser);
    return Boolean(verifiedUser);
  } catch (error) {
    if ((error as { cause?: { code?: string } }).cause?.code === "23505") return false;
    throw error;
  }
}
