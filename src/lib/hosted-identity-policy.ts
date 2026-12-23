import { z } from "zod";

export const diditProvider = "didit-sandbox";
export const stripeIdentityProvider = "stripe-sandbox";
export const hostedIdentityProviders = [diditProvider, stripeIdentityProvider] as const;
export type HostedIdentityProvider = (typeof hostedIdentityProviders)[number];

export const failureReasons = z.enum(["retryable", "unsupported-document", "consent-declined", "human-review", "cancelled"]);
export type IdentityFailureReason = z.infer<typeof failureReasons>;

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
