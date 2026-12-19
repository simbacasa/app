import { z } from "zod";

export const diditProvider = "didit-sandbox";
export const stripeIdentityProvider = "stripe-sandbox";
export const hostedIdentityProviders = [diditProvider, stripeIdentityProvider] as const;
export type HostedIdentityProvider = (typeof hostedIdentityProviders)[number];

export const failureReasons = z.enum(["retryable", "unsupported-document", "consent-declined", "human-review", "cancelled"]);
export type IdentityFailureReason = z.infer<typeof failureReasons>;

export function sandboxIdentityEnvironment(env = process.env) {
  return (env.NODE_ENV === "development" && !env.APP_ENV && !env.VERCEL_ENV)
    || (env.VERCEL_ENV === "preview" && env.APP_ENV === "staging" && env.VERCEL_TARGET_ENV !== "production");
}
