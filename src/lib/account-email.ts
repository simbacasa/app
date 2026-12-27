import { communityEmailLanguage } from "./transactional-email/language";
import { emailCatalogue } from "./transactional-email/render";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, inArray, lte, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { accountEmailChallenges, billingEmailDispatches, users, type User } from "@/db/schema";
import { sendAccountEmail } from "./billing-email";
import { hasAcceptedOnboarding } from "./onboarding-progress";
import { siteUrl } from "./bot";
import { emailRetryStates, isEmailDispatchRetry } from "./email-dispatch-status";

export const accountEmailInput = z.string().trim().toLowerCase().pipe(z.email().max(254))
  .refine(email => !email.endsWith(".invalid"), "Enter an email address that can receive messages.");

export async function pendingAccountEmail(userId: string) {
  const [challenge] = await getDb().select({ email: accountEmailChallenges.email }).from(accountEmailChallenges)
    .where(eq(accountEmailChallenges.userId, userId));
  return challenge?.email;
}

/**
 * What became of the latest confirmation email if it didn't go out: "waiting" is sent later by itself
 * (for example when the daily limit is reached), "failed" is not.
 */
export async function accountEmailRefused(userId: string) {
  const [refused] = await getDb().select({ state: billingEmailDispatches.state }).from(accountEmailChallenges)
    .innerJoin(billingEmailDispatches, eq(billingEmailDispatches.key, sql`${dispatchPrefix} || ${accountEmailChallenges.tokenHash}`))
    .where(and(eq(accountEmailChallenges.userId, userId), inArray(billingEmailDispatches.state, [...emailRetryStates, "failed"])));
  return !refused ? null : isEmailDispatchRetry(refused.state) ? "waiting" as const : "failed" as const;
}

const dispatchPrefix = "verify-account:";
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/** A link lasts a day, so an email that arrives late or overnight still works. */
function newLink(now = new Date()) {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hash(token), issuedAt: now, expiresAt: new Date(now.getTime() + 24 * 60 * 60_000) };
}

export async function prepareAccountEmail(tx: Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0],
  user: Pick<User, "id" | "accountEmail" | "accountEmailVerifiedAt">, email: string) {
  if (user.accountEmail === email && user.accountEmailVerifiedAt) return { status: "verified" } as const;
  const [occupied] = await tx.select({ id: users.id }).from(users).where(and(ne(users.id, user.id), or(
    eq(users.accountEmail, email), and(eq(users.emailVerified, true), sql`lower(${users.email}) = ${email}`),
  ))).limit(1);
  if (occupied) return { status: "unavailable" } as const;
  const [previous] = await tx.select().from(accountEmailChallenges).where(eq(accountEmailChallenges.userId, user.id));
  if (previous && Date.now() - previous.issuedAt.getTime() < 60_000) {
    return { status: previous.email === email ? "pending" : "wait" } as const;
  }
  const { token, ...link } = newLink();
  const values = { email, ...link };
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

export async function sendAccountEmailLink(email: string, token: string) {
  const locale = communityEmailLanguage;
  const url = siteUrl(`/account-email/confirm?token=${encodeURIComponent(token)}`);
  const copy = emailCatalogue["verify-email"][locale];
  return sendAccountEmail(`${dispatchPrefix}${hash(token)}`, email,
    copy.subject, `${copy.intro}\n\n${url}`,
    { scenario: "verify-email", locale, actionUrl: url });
}

/** Send the confirmation emails the provider refused earlier. We don't keep the link itself, so each gets a new one. */
export async function sendWaitingConfirmationEmails(deadline: number) {
  const db = getDb();
  const waiting = await db.select({ userId: accountEmailChallenges.userId, email: accountEmailChallenges.email,
    tokenHash: accountEmailChallenges.tokenHash, dispatch: billingEmailDispatches.key }).from(accountEmailChallenges)
    .innerJoin(billingEmailDispatches, eq(billingEmailDispatches.key, sql`${dispatchPrefix} || ${accountEmailChallenges.tokenHash}`))
    .innerJoin(users, eq(users.id, accountEmailChallenges.userId))
    .where(and(inArray(billingEmailDispatches.state, emailRetryStates), lte(billingEmailDispatches.retryAt, new Date()),
      eq(users.isBanned, false), ne(users.memberStatus, "rejected")))
    .orderBy(accountEmailChallenges.issuedAt);
  let sent = 0;
  for (const { userId, email, tokenHash, dispatch } of waiting) {
    if (Date.now() >= deadline) break;
    const { token, ...link } = newLink();
    // Skip anyone who confirmed or asked for another email in the meantime.
    const [renewed] = await db.update(accountEmailChallenges).set(link)
      .where(and(eq(accountEmailChallenges.userId, userId), eq(accountEmailChallenges.tokenHash, tokenHash)))
      .returning({ userId: accountEmailChallenges.userId });
    if (!renewed) continue;
    await db.delete(billingEmailDispatches).where(eq(billingEmailDispatches.key, dispatch));
    if (await sendAccountEmailLink(email, token)) sent++;
    else if (await accountEmailRefused(userId) === "waiting") break; // Still over the limit, so the others would be refused too.
  }
  return sent;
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
      await tx.update(users).set({
        accountEmail: challenge.email, accountEmailVerifiedAt: now,
        ...(complete && (!user.communityActivationRequired || user.communityActivatedAt) && !user.onboardingCompletedAt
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
