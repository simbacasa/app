export const MIN_MONTHLY_EUROS = 5;
export const MAX_MONTHLY_CENTS = 99_999_900;
export const ANNUAL_CONTRIBUTION_EUROS = { happy: 20, mighty: 30 } as const;
export type AnnualContributionOption = keyof typeof ANNUAL_CONTRIBUTION_EUROS | "custom";

export function annualContributionOption(cents: number, option?: unknown): AnnualContributionOption {
  if (option === "custom") return "custom";
  if (cents === ANNUAL_CONTRIBUTION_EUROS.happy * 100) return "happy";
  if (cents === ANNUAL_CONTRIBUTION_EUROS.mighty * 100) return "mighty";
  return "custom";
}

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

export type MembershipInterval = "month" | "year";
export const MINIMUM_CONTRIBUTION_EUROS = { month: MIN_MONTHLY_EUROS, year: ANNUAL_CONTRIBUTION_EUROS.happy } as const;

export function isRecurringContribution(cents: unknown, interval: MembershipInterval): cents is number {
  return isMonthlyContribution(cents) && cents >= MINIMUM_CONTRIBUTION_EUROS[interval] * 100;
}

export function recurringContributionCents(input: unknown, interval: MembershipInterval): number | null {
  const cents = monthlyContributionCents(input);
  return isRecurringContribution(cents, interval) ? cents : null;
}
