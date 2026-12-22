export const MIN_MONTHLY_EUROS = 5;
export const MAX_MONTHLY_CENTS = 99_999_900;
export const ANNUAL_CONTRIBUTION_EUROS = { happy: 20, mighty: 30 } as const;
export const MIN_SUPPORTER_CONTRIBUTION_EUROS = ANNUAL_CONTRIBUTION_EUROS.mighty;
export const SUPPORTER_CONTRIBUTION_PRESETS = [50, 75, 100] as const;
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

export function isRecurringContribution(cents: unknown, interval: MembershipInterval, option?: unknown): cents is number {
  if (!isMonthlyContribution(cents)) return false;
  if (interval === "month") return true;
  if (option === "happy" || option === "mighty") return cents === ANNUAL_CONTRIBUTION_EUROS[option] * 100;
  if (option !== undefined && option !== "custom") return false;
  return (option === undefined && cents === ANNUAL_CONTRIBUTION_EUROS.happy * 100)
    || cents >= MIN_SUPPORTER_CONTRIBUTION_EUROS * 100;
}

export function recurringContributionCents(input: unknown, interval: MembershipInterval, option?: unknown): number | null {
  const cents = monthlyContributionCents(input);
  return isRecurringContribution(cents, interval, option) ? cents : null;
}
