/**
 * How long we keep data. Boris agreed these periods on 26 December 2026 as the proposal for the
 * lawyer. This is the only place to change one, with two things to change alongside it: the privacy
 * notice, and for the HQ log the trigger hq_audit_keep_three_years (migration 0092).
 *
 * `months` counts from the day itself. `yearsFromYearEnd` counts from the end of that calendar year
 * in Berlin: with 3 years, something from 26 December 2026 is deleted from 1 January 2030.
 */
export type Period = { months: number } | { yearsFromYearEnd: number };

export const keepFor = {
  /** Profile, photos, posts and drafts of a member we removed. */
  removedMemberDetails: { months: 6 },
  /** What is left of them after that: name, Telegram ID, email, reason and refund. */
  removedMemberRecord: { yearsFromYearEnd: 3 },
  declinedApplication: { months: 6 },
  unfinishedApplication: { months: 6 },
  /** Without a visit and without a paid membership. The warning goes out a month earlier. */
  inactiveAccountWarning: { months: 23 },
  inactiveAccount: { months: 24 },
  draft: { months: 12 },
  endedPost: { months: 12 },
  solvedContactMessage: { months: 12 },
  handledReport: { yearsFromYearEnd: 3 },
  dismissedReport: { months: 6 },
  /** Ordinary check-ins. They go earlier when an account does. */
  stayFeedback: { yearsFromYearEnd: 3 },
  /** Counted from the day HQ closed it. Open ones and ones kept for a legal claim wait for a person. */
  closedConcern: { months: 6 },
  hqLog: { yearsFromYearEnd: 3 },
  /** Fixed by law for business letters. Invoices, 8 years, are kept by Stripe and not deleted here. */
  contractRecord: { yearsFromYearEnd: 6 },
  /** Sign-in addresses of expired sessions and finished clean-up tasks. */
  technicalRecord: { months: 1 },
} satisfies Record<string, Period>;

/** Nothing is deleted after this time: HQ is reminded to let a suspended member back in or remove them. */
export const suspensionReminder: Period = { months: 3 };

/** Nothing is closed or deleted after this time: HQ is reminded to finish looking into a concern about a stay. */
export const openConcernReminder: Period = { months: 3 };

const berlinYear = (date: Date) =>
  Number(new Intl.DateTimeFormat("en", { timeZone: "Europe/Berlin", year: "numeric" }).format(date));

/** Midnight on 1 January in Berlin, which is always one hour ahead of UTC in winter. */
const newYear = (year: number) => new Date(Date.UTC(year, 0, 1) - 3_600_000);

/** The same day some months away, or the last day of that month if it is shorter. */
function addMonths(date: Date, months: number) {
  const moved = new Date(date);
  moved.setUTCDate(1);
  moved.setUTCMonth(moved.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(moved.getUTCFullYear(), moved.getUTCMonth() + 1, 0)).getUTCDate();
  moved.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return moved;
}

/** Anything from before this moment has been kept long enough. */
export function cutoff(period: Period, now: Date) {
  return "months" in period ? addMonths(now, -period.months) : newYear(berlinYear(now) - period.yearsFromYearEnd);
}

/** When something from this date will be deleted. */
export function deletedFrom(period: Period, since: Date) {
  return "months" in period ? addMonths(since, period.months) : newYear(berlinYear(since) + period.yearsFromYearEnd + 1);
}

export function periodLabel(period: Period) {
  if ("yearsFromYearEnd" in period) return `${period.yearsFromYearEnd} years, counted from the end of the year`;
  return period.months === 1 ? "1 month" : period.months === 24 ? "2 years" : `${period.months} months`;
}

export type RetentionMode = "off" | "list" | "delete";

/**
 * Staging lists what would go and deletes nothing. The live site does nothing until
 * DATA_RETENTION_MODE is set, because a deletion can't be undone.
 */
export function retentionMode(env: Record<string, string | undefined> = process.env): RetentionMode {
  const chosen = env.DATA_RETENTION_MODE;
  if (chosen === "off" || chosen === "list" || chosen === "delete") return chosen;
  const live = env.VERCEL_ENV === "production" || env.APP_ENV === "production";
  return live ? "off" : "list";
}

/**
 * Stored photos without an account are only deleted from the bucket named here. If staging and the
 * live site ever shared a bucket, each would take the other's photos for leftovers.
 */
export function photoSweepAllowed(env: Record<string, string | undefined> = process.env) {
  return retentionMode(env) === "delete" && Boolean(env.R2_BUCKET) && env.DATA_RETENTION_PHOTO_BUCKET === env.R2_BUCKET;
}
