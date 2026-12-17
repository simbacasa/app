import { createHmac } from "node:crypto";

export const safetyReasons = {
  house_rules: "Serious House Rules violation",
  repeated_misconduct: "Repeated misconduct",
  fraud: "Documented fraud",
  serious_safety: "Serious safety concern",
  verification: "Verification concern",
  other: "Other",
} as const;

export type SafetyReason = keyof typeof safetyReasons;

export function isSafetyReason(value: unknown): value is SafetyReason {
  return typeof value === "string" && Object.hasOwn(safetyReasons, value);
}

function configuredMonths(value: string | undefined, maximum: number) {
  const months = Number(value);
  return Number.isInteger(months) && months >= 1 && months <= maximum ? months : maximum;
}

export function safetyFlagMonths(reason: SafetyReason, env: Record<string, string | undefined> = process.env) {
  return reason === "fraud" || reason === "serious_safety"
    ? configuredMonths(env.HQ_SAFETY_SERIOUS_MONTHS, 24)
    : configuredMonths(env.HQ_SAFETY_MODERATION_MONTHS, 12);
}

export function canRetainSafetyReason(reason: SafetyReason) {
  return reason !== "other" && reason !== "verification";
}

export function safetyMatchingKey(env: Record<string, string | undefined> = process.env) {
  if (env.HQ_SAFETY_MATCHING_ENABLED !== "true") return null;
  const production = env.VERCEL_ENV === "production" || env.APP_ENV === "production" || env.HQ_ORIGIN?.replace(/\/$/, "") === "https://hq.simbacasa.com";
  const isolated = env.VERCEL_ENV === "preview" || env.APP_ENV === "staging" ||
    env.NODE_ENV === "test" || (env.NODE_ENV === "development" && env.HQ_SYNTHETIC_TEST === "true");
  if ((production || !isolated) && env.HQ_SAFETY_POLICY_APPROVED !== "true") return null;
  const key = env.HQ_SAFETY_MATCHING_KEY;
  return key && /^[0-9a-f]{64}$/i.test(key) ? Buffer.from(key, "hex") : null;
}

type IdentifierSource = {
  telegramId: number | null;
  accountEmail: string | null;
  accountEmailVerifiedAt: Date | null;
  email: string;
  emailVerified: boolean;
};

export function protectedSafetyIdentifiers(person: IdentifierSource, key: Buffer) {
  const protect = (kind: string, value: string) => createHmac("sha256", key)
    .update(`simbacasa-hq-safety:v1:${kind}:${value}`).digest("hex");
  const email = (person.accountEmailVerifiedAt ? person.accountEmail : null)
    ?? (person.emailVerified ? person.email : null);
  const verifiedEmail = email?.trim().toLowerCase();
  return {
    telegramDigest: person.telegramId ? protect("telegram", String(person.telegramId)) : null,
    emailDigest: verifiedEmail && !verifiedEmail.endsWith(".invalid") ? protect("email", verifiedEmail) : null,
  };
}
