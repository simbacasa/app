import { todayInBerlin } from "./dates";

export const MEMBERSHIP_TERMS_VERSION = "2026-12-v0.9-annual-launch-test-draft";
export function cancelsAtPeriodEnd(version: string | null | undefined) {
  return version === MEMBERSHIP_TERMS_VERSION
    || version === "2026-12-v0.8-annual-launch-test-draft"
    || version === "2026-12-v0.7-launch-test-draft";
}
export type MembershipLocale = "en" | "de";

/**
 * Annual membership payments switch, set with MEMBERSHIP_PAYMENTS:
 * - "off" (or unset): no membership checkout, billing changes, refunds or renewal handling.
 * - "sandbox": all of that, but only with a Stripe test key (sk_test_/rk_test_), the webhook
 *   secret and the membership product. Used locally and on staging.
 * Live payments are not built yet, so any other value, or a live key, counts as "off".
 */
export function membershipPaymentsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.MEMBERSHIP_PAYMENTS === "sandbox"
    && /^(sk|rk)_test_/.test(env.STRIPE_SECRET_KEY ?? "")
    && Boolean(env.STRIPE_WEBHOOK_SECRET && env.STRIPE_MEMBERSHIP_PRODUCT);
}

export function isStagingEmailEnvironment(env: Record<string, string | undefined> = process.env): boolean {
  return env.APP_ENV === "staging" || env.VERCEL_ENV === "preview"
    || (env.VERCEL_ENV !== "production" && env.APP_ENV !== "production"
      && env.STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS !== undefined);
}

export function membershipTestEmails(env: Record<string, string | undefined> = process.env): string[] {
  const staging = isStagingEmailEnvironment(env);
  const input = staging ? env.STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS : env.MEMBERSHIP_TEST_EMAILS;
  const recipients = (input ?? "").split(",").map(entry => entry.trim().toLowerCase()).filter(Boolean);
  return staging ? recipients.filter(email => email === "hello@simbacasa.com").slice(0, 1) : recipients;
}

export function membershipTestInbox(email: string, env: Record<string, string | undefined> = process.env): boolean {
  return membershipTestEmails(env).includes(email.trim().toLowerCase());
}

/** Hosted staging: the staging Vercel preview, or APP_ENV=staging. */
export function isHostedStaging(env: Record<string, string | undefined> = process.env): boolean {
  return env.VERCEL_ENV === "preview" || env.APP_ENV === "staging";
}

/** Addresses on the reserved ".invalid" domain (seeded and Telegram-only accounts) can never receive mail. */
export function undeliverableAddress(email: string): boolean {
  return /\.invalid$/i.test(email.trim());
}

/**
 * Who receives billing emails (contract, invoices, renewal, payment and cancellation notices).
 *
 * Hosted staging: every member, the way production will once payments are live. Decided by
 * Ezequiel on 19 Dec 2026 so staging behaves like production and testers see their own billing
 * emails, exactly as production will send them. ".invalid" addresses (placeholders for accounts
 * without an email) are skipped, since no inbox exists behind them. STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS is no longer needed on hosted staging.
 *
 * Everywhere else (local development, and production while payments are sandbox-only): only the
 * test inboxes from membershipTestEmails().
 */
export function billingEmailsToEveryone(env: Record<string, string | undefined> = process.env): boolean {
  return isHostedStaging(env);
}

export function billingEmailAllowed(email: string, env: Record<string, string | undefined> = process.env): boolean {
  if (billingEmailsToEveryone(env)) return !undeliverableAddress(email);
  return membershipTestInbox(email, env);
}

export function billingDate(date: Date, locale: MembershipLocale): string {
  return date.toLocaleDateString(locale === "de" ? "de-DE" : "en-GB", {
    timeZone: "Europe/Berlin", day: "numeric", month: "long", year: "numeric",
  });
}

export function contribution(cents: number, locale: MembershipLocale): string {
  return new Intl.NumberFormat(locale === "de" ? "de-DE" : "en-IE", {
    style: "currency", currency: "EUR", minimumFractionDigits: cents % 100 ? 2 : 0,
  }).format(cents / 100);
}

export function renewalGraceEnd(periodStart: Date): Date {
  return new Date(periodStart.getTime() + 14 * 86_400_000);
}

export function plannedTermination(now: Date, firstTermEnd: Date): Date {
  if (todayInBerlin(now) < todayInBerlin(firstTermEnd)) return firstTermEnd;
  const local = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });
  const parts = Object.fromEntries(local.formatToParts(now).map(({ type, value }) => [type, Number(value)]));
  const monthEnd = new Date(Date.UTC(parts.year, parts.month + 1, 0)).getUTCDate();
  const wallTime = Date.UTC(parts.year, parts.month, Math.min(parts.day, monthEnd), parts.hour, parts.minute, parts.second);
  const offset = new Intl.DateTimeFormat("en", { timeZone: "Europe/Berlin", timeZoneName: "longOffset" })
    .formatToParts(new Date(wallTime)).find(({ type }) => type === "timeZoneName")?.value;
  const hours = Number(offset?.match(/GMT[+](\d{2}):00/)?.[1] ?? 1);
  return new Date(wallTime - hours * 3_600_000);
}

export function unusedContribution(cents: number, start: Date, end: Date, termination: Date): number {
  const startsOn = todayInBerlin(start);
  const endsOn = todayInBerlin(end);
  const days = endsOn - startsOn;
  if (days <= 0 || !Number.isSafeInteger(cents) || cents < 0 || termination >= end) return 0;
  const remaining = Math.min(days, Math.max(0, endsOn - todayInBerlin(termination)));
  return Math.round(cents * remaining / days);
}

export function unpaidEndsAt(periodStart: Date): Date {
  return new Date(periodStart.getTime() + 30 * 86_400_000);
}
