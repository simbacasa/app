export const MIN_MONTHLY_EUROS = 5;
export const MAX_MONTHLY_CENTS = 99_999_900;
export const DEFAULT_MONTHLY_CENTS = 1000;

export function isMonthlyContribution(cents: unknown): cents is number {
  return typeof cents === "number" && Number.isSafeInteger(cents)
    && cents >= MIN_MONTHLY_EUROS * 100 && cents <= MAX_MONTHLY_CENTS && cents % 100 === 0;
}

export function monthlyContributionCents(input: unknown): number | null {
  const value = typeof input === "number" ? String(input) : typeof input === "string" ? input.trim() : "";
  if (!/^\d+$/.test(value)) return null;
  const cents = Number(value) * 100;
  return isMonthlyContribution(cents) ? cents : null;
}
