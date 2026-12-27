import { z } from "zod";

export const diditProvider = "didit-sandbox";
export const stripeIdentityProvider = "stripe-sandbox";
export const hostedIdentityProviders = [diditProvider, stripeIdentityProvider] as const;
export type HostedIdentityProvider = (typeof hostedIdentityProviders)[number];

/** Audit entry for a person who moved from Didit to Stripe by themselves. */
export const providerSwitchAction = "identity-provider-switched";

export const failureReasons = z.enum(["retryable", "unsupported-document", "consent-declined", "human-review", "cancelled"]);
export type IdentityFailureReason = z.infer<typeof failureReasons>;

/** Didit's reviewer has to decide, until its documents are due for deletion. Then that check starts over. Stripe has no reviewer. */
export function awaitsHumanReview(attempt?: { provider: string; failureReason: string | null; evidenceCleanupQueuedAt: Date | null }) {
  return attempt?.provider === diditProvider && attempt.failureReason === "human-review" && !attempt.evidenceCleanupQueuedAt;
}

/**
 * Real or test identity checks. Local machines and staging always use the test account.
 * Production has the one switch, IDENTITY_CHECKS=sandbox or live, like MEMBERSHIP_PAYMENTS.
 */
export function identityChecksMode(env = process.env): "sandbox" | "live" | null {
  if (sandboxIdentityEnvironment(env)) return "sandbox";
  if (env.VERCEL_ENV !== "production") return null;
  return env.IDENTITY_CHECKS === "live" || env.IDENTITY_CHECKS === "sandbox" ? env.IDENTITY_CHECKS : null;
}

export function sandboxIdentityEnvironment(env = process.env) {
  return (env.NODE_ENV === "development" && !env.APP_ENV && !env.VERCEL_ENV)
    || (env.VERCEL_ENV === "preview" && env.APP_ENV === "staging" && env.VERCEL_TARGET_ENV !== "production");
}

/**
 * Who may use a provider's test account: a comma-separated list of user ids, or "*" for every user.
 * "*" was chosen by Ezequiel on 19 Dec 2026 so new staging accounts can test the whole flow;
 * it is also what applies when no list is set.
 */
export function identityTesters(value: string | undefined): { has(userId: string): boolean } | null {
  const ids = (value ?? "").split(",").map(id => id.trim()).filter(Boolean);
  if (ids.length === 1 && ids[0] === "*") return { has: userId => !!userId };
  if (!ids.length || ids.includes("*")) return null;
  const set = new Set(ids);
  return { has: userId => set.has(userId) };
}
