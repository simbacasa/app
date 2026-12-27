/** Shared by HQ's form and its endpoint (docs/STAY_FEEDBACK.md). */

/** The HQ log keeps only one of these, because it outlasts the concern. */
export const concernOutcomes = {
  resolved: "Sorted out with the members",
  action_taken: "We took action",
  no_action: "No action needed",
} as const;
export type ConcernOutcome = keyof typeof concernOutcomes;

export const HOLD_REASON_MAX = 500;
/** A person looks at every concern kept for a legal claim at least once a year. */
export const HOLD_MAX_DAYS = 365;
