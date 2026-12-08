import type { NearMiss, Shortfall } from "./matching";

/** How many blocks the fit meter has. */
export const FIT_SEGMENTS = 10;

type Criterion = "dates" | "length" | "price" | "people";

const CRITERION: Record<Shortfall["kind"], Criterion> = {
  partialAvailability: "dates",
  startsLate: "dates",
  endsEarly: "dates",
  hostMinStay: "length",
  hostMaxStay: "length",
  overBudget: "price",
  tooSmall: "people",
};

/**
 * How well a near miss fits, as a whole percent from 0 to 99.
 *
 * - Only some of the nights are free: the share of the requested nights that
 *   are free (16 of 19 nights → 84%), reduced by a third for each other
 *   criterion (stay length, price, people) that doesn't fit.
 * - Otherwise: the share of the four criteria (dates, stay length, price,
 *   people) that fit (3 of 4 → 75%).
 *
 * A near miss never reads as 100%: that is reserved for exact matches.
 */
export function fitPercent(near: NearMiss): number {
  const failing = new Set(near.shortfalls.map((s) => CRITERION[s.kind]));
  const partial = near.shortfalls.find(
    (s): s is Extract<Shortfall, { kind: "partialAvailability" }> => s.kind === "partialAvailability",
  );

  let share: number;
  if (partial && partial.wantedNights > 0) {
    const otherFails = [...failing].filter((c) => c !== "dates").length;
    share = (partial.availableNights / partial.wantedNights) * ((3 - otherFails) / 3);
  } else {
    share = (4 - failing.size) / 4;
  }

  return Math.min(99, Math.max(0, Math.floor(share * 100)));
}

/** Filled blocks for a percent. Rounds down, so only 100% fills every block. */
export function fitSegments(percent: number): number {
  const p = Math.min(100, Math.max(0, percent));
  return Math.floor((p / 100) * FIT_SEGMENTS);
}
