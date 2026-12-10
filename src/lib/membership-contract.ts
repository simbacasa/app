export const MEMBERSHIP_TERMS_VERSION = "2026-12-renewal-test-v1";
export type MembershipLocale = "en" | "de";

export function renewalTestEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.MEMBERSHIP_RENEWAL_TEST === "1"
    && /^(sk|rk)_test_/.test(env.STRIPE_SECRET_KEY ?? "")
    && Boolean(env.STRIPE_WEBHOOK_SECRET && env.STRIPE_MEMBERSHIP_PRODUCT);
}

export function membershipTestInbox(email: string, env: Record<string, string | undefined> = process.env): boolean {
  return (env.MEMBERSHIP_TEST_EMAILS ?? "").split(",").some((entry) => entry.trim().toLowerCase() === email.toLowerCase());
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
  if (now < firstTermEnd) return firstTermEnd;
  const end = new Date(now);
  const day = end.getUTCDate();
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + 1);
  const last = new Date(end);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  end.setUTCDate(Math.min(day, last.getUTCDate()));
  return end;
}
