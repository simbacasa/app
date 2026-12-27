import type { NearMiss } from "./matching";

/** How many blocks the fit meter has. */
export const FIT_SEGMENTS = 10;

type Criterion = "length" | "people";

const CRITERION: Record<"hostMinStay" | "hostMaxStay" | "tooSmall", Criterion> = {
  hostMinStay: "length",
  hostMaxStay: "length",
  tooSmall: "people",
};

/**
 * How well a near miss fits, from 0 to 1: the share of the requested nights
 * that are free, times the budget as a share of the price, less a quarter for
 * each other criterion (stay length, people) that doesn't fit. 12 of 14 nights
 * is 0.86, and €52 against a budget of €50 is 0.96. A home that is free on
 * none of the nights is 0.
 */
export function fitShare(near: NearMiss): number {
  let share = 1;
  const others = new Set<Criterion>();
  for (const s of near.shortfalls) {
    if (s.kind === "partialAvailability") share *= s.availableNights / s.wantedNights;
    else if (s.kind === "overBudget") share *= s.share;
    else if (s.kind === "startsLate" || s.kind === "endsEarly") return 0;
    else others.add(CRITERION[s.kind]);
  }
  return share * 0.75 ** others.size;
}

/** The same as a whole percent. Never 100%: that is reserved for exact matches. */
export function fitPercent(near: NearMiss): number {
  return Math.min(99, Math.max(0, Math.floor(fitShare(near) * 100)));
}

/** Filled blocks for a percent. Rounds down, so only 100% fills every block. */
export function fitSegments(percent: number): number {
  const p = Math.min(100, Math.max(0, percent));
  return Math.floor((p / 100) * FIT_SEGMENTS);
}
