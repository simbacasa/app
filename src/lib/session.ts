/**
 * Session helpers for server components and route handlers.
 *
 * Sessions are validated HERE, never in middleware: on Workers, middleware
 * runs before the D1 binding is usable for this kind of work, so middleware
 * does a cheap cookie-presence check only and every real authorisation
 * decision happens in the route.
 */
import { cache } from "react";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { getSessionAuth } from "./auth";
import { getDb } from "@/db";
import { users, type User } from "@/db/schema";
import { hasContact } from "./contact";
import { accountEmailNeeded, canSubmitIdentity, hasAcceptedOnboarding, onboardingReady } from "./onboarding-progress";
import { communityActivationPending } from "./community-activation-policy";
import { idCheckRequiredToPublish } from "./pilot-flags";
import { Refusal } from "./refusal";
import { reportError } from "./report-error";

/** The signed-in user, shared by server components rendering the same request. */
export const currentUser = cache(async function currentUser(): Promise<User | null> {
  const session = await getSessionAuth().api.getSession({ headers: await headers() });
  if (!session?.user?.id) return null;

  const rows = await getDb().select().from(users).where(eq(users.id, session.user.id)).limit(1);
  return rows[0] ?? null;
});

/** The signed-in user, or throw. Use in routes that must not be reached anonymously. */
export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) throw new UnauthorizedError();
  if (user.isBanned) throw new BannedError();
  return user;
}

/** Approved community membership, independent of how the member can be reached. */
export async function requireApprovedMember(): Promise<User> {
  const user = await requireUser();
  if (!isMember(user)) throw new MembershipRequiredError();
  return user;
}

export async function requireActivatedMember(): Promise<User> {
  const user = await requireApprovedMember();
  if (!onboardingReady(user)) throw new OnboardingRequiredError();
  return user;
}

export async function requireMarketplaceContact(): Promise<User> {
  const user = await requireApprovedMember();
  requireVerifiedContact(user);
  if (!onboardingReady(user)) throw new OnboardingRequiredError();
  return user;
}

export async function requireContactableUser(): Promise<User> {
  const user = await requireApprovedMember();
  if (!hasContact(user)) throw new ContactRequiredError();
  return user;
}

/** Publishing requires approved membership, completed onboarding and the existing ID check. */
export async function requirePublisher(): Promise<User> {
  const user = await requireApprovedMember();
  requirePublishingOnboarding(user);
  return user;
}

export function requirePublishingOnboarding(user: User): void {
  requireOnboarding(user);
  if (accountEmailNeeded(user) || communityActivationPending(user)) throw new OnboardingRequiredError();
  if (needsIdCheckToPublish(user)) throw new IdCheckRequiredError();
}

export function requireOnboarding(user: Parameters<typeof hasAcceptedOnboarding>[0]): void {
  if (!hasAcceptedOnboarding(user)) throw new OnboardingRequiredError();
}

export async function requireIdentityApplicant(): Promise<User> {
  const user = await requireUser();
  requireOnboarding(user);
  if (!canSubmitIdentity(user)) throw new MembershipRequiredError();
  return user;
}

export function requireVerifiedContact(user: Pick<User, "idCheckStatus">): void {
  if (!isIdVerified(user)) throw new ContactVerificationRequiredError();
}

/** Whether this member still has to pass the ID check before publishing. */
export function needsIdCheckToPublish(user: Pick<User, "idCheckStatus">): boolean {
  return idCheckRequiredToPublish() && !isIdVerified(user);
}

export function isIdVerified(user: Pick<User, "idCheckStatus">): boolean {
  return user.idCheckStatus === "verified";
}

/** Approved by an admin (or here before invites existed). */
export function isMember(user: Pick<User, "memberStatus"> & Parameters<typeof accountEmailNeeded>[0] & Parameters<typeof communityActivationPending>[0]): boolean {
  return user.memberStatus === "member" && !accountEmailNeeded(user) && !communityActivationPending(user);
}

export class UnauthorizedError extends Refusal {
  constructor() { super("You need to sign in to do that."); }
}
export class BannedError extends Refusal {
  constructor() { super("This account has been suspended."); }
}
export class ContactRequiredError extends Refusal {
  constructor() { super("Set a Telegram username first, so people can reach you."); }
}
export class MembershipRequiredError extends Refusal {
  constructor() { super("Our team needs to approve your application first."); }
}
class OnboardingRequiredError extends Refusal {
  constructor() { super("Complete your profile and accept the House Rules first."); }
}
export class IdCheckRequiredError extends Refusal {
  constructor() {
    super("We need to check your ID before you can publish.");
  }
}
class ContactVerificationRequiredError extends Refusal {
  constructor() { super("Verify your ID to get in touch."); }
}

export class ForbiddenError extends Refusal {
  constructor() { super("You don't have access to that."); }
}

/** Map a thrown auth error to an HTTP response. */
export function authErrorResponse(error: unknown, report = true): Response | null {
  if (error instanceof UnauthorizedError) return json(401, error.message);
  if (error instanceof BannedError) return json(403, error.message);
  if (error instanceof ContactRequiredError) return json(403, error.message, { needsContact: true });
  if (error instanceof MembershipRequiredError) return json(403, error.message, { needsMembership: true });
  if (error instanceof OnboardingRequiredError) return json(403, error.message, { needsOnboarding: true });
  if (error instanceof IdCheckRequiredError) return json(403, error.message, { needsIdCheck: true });
  if (error instanceof ContactVerificationRequiredError) return json(403, error.message, { needsIdCheck: true });
  if (error instanceof ForbiddenError) return json(403, error.message);
  // The caller answers with a plain "Couldn't save that", so without this nobody would hear of it.
  if (report && !(error instanceof Refusal)) reportError(error);
  return null;
}

function json(status: number, error: string, extra: Record<string, unknown> = {}) {
  return Response.json({ error, ...extra }, { status });
}
