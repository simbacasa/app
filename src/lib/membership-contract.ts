import { todayInBerlin } from "./dates";

export const ROARING_MEMBERSHIP_NAME = "SimbaCasa Roaring Membership";

export const MEMBERSHIP_TERMS_VERSION = "2026-12-v0.9-annual-launch-test-draft";
export const ANNUAL_CHANGE_CONSENT_VERSION = "annual-contribution-change-v1";

export function annualChangeConsent(cents: number, renewalAt: Date, locale: MembershipLocale) {
  const amount = contribution(cents, locale);
  const date = billingDate(renewalAt, locale);
  return locale === "de"
    ? `Ich stimme zu, ab dem ${date} jährlich ${amount} zu zahlen, bis ich kündige.`
    : `I agree to pay ${amount} per year from ${date} until I cancel.`;
}

export function cancelsAtPeriodEnd(version: string | null | undefined) {
  return version === MEMBERSHIP_TERMS_VERSION
    || version === "2026-12-v0.8-annual-launch-test-draft"
    || version === "2026-12-v0.7-launch-test-draft";
}
export type MembershipLocale = "en" | "de";

type Env = Record<string, string | undefined>;

const isProduction = (env: Env) => !isHostedStaging(env) && (env.VERCEL_ENV === "production" || env.APP_ENV === "production");

/**
 * The one payments switch, MEMBERSHIP_PAYMENTS (Ezequiel, 23 Dec 2026):
 * - "off" (or unset): nothing can be bought, changed or refunded.
 * - "sandbox": Stripe's test mode, with the STRIPE_* settings.
 * - "live": real money, with the STRIPE_LIVE_* settings. Production only; staging and local stay in test mode.
 * Both sets of keys can sit in production, so changing mode is changing this one value.
 */
export function paymentsMode(env: Env = process.env): "off" | "sandbox" | "live" {
  const mode = env.MEMBERSHIP_PAYMENTS;
  if (mode === "live") return isProduction(env) ? "live" : "off";
  return mode === "sandbox" ? "sandbox" : "off";
}

export function stripeSetting(name: "SECRET_KEY" | "WEBHOOK_SECRET" | "MEMBERSHIP_PRODUCT" | "COMMUNITY_JOINING_PRICE", env: Env = process.env) {
  return env[`${paymentsMode(env) === "live" ? "STRIPE_LIVE_" : "STRIPE_"}${name}`];
}

/** The secret key for the current mode, or null. A key pasted into the wrong slot doesn't count, so test mode can never charge. */
export function stripeKey(env: Env = process.env): string | null {
  const mode = paymentsMode(env);
  const key = stripeSetting("SECRET_KEY", env) ?? "";
  return mode !== "off" && (mode === "live" ? /^(sk|rk)_live_/ : /^(sk|rk)_test_/).test(key) ? key : null;
}

export function membershipPaymentsEnabled(env: Env = process.env): boolean {
  return Boolean(stripeKey(env) && stripeSetting("WEBHOOK_SECRET", env) && stripeSetting("MEMBERSHIP_PRODUCT", env));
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
 * Staging and production: every member who pays, in test mode too, so both behave the same.
 * ".invalid" addresses (placeholders for accounts without an email) are skipped, since no inbox
 * exists behind them. Local development: only the test inboxes from membershipTestEmails().
 */
export function billingEmailsToEveryone(env: Env = process.env): boolean {
  return isHostedStaging(env) || isProduction(env);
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
