import { todayInBerlin, toDayNumber } from "./dates";

/**
 * Posting rules, kept apart from listings.ts so the browser can import them
 * without pulling in the database code.
 */

/**
 * At most this many homes live at once per member: agreed with Boris, to stop
 * one person filling the board. Taken, archived and hidden ones don't count.
 */
export const MAX_ACTIVE_LISTINGS = 2;

export const TOO_MANY_LISTINGS =
  "You already have two homes online. Take one offline first.";

export const HOME_IN_CITY_ALREADY = "You already have an active home offer in this city.";

/**
 * At most this many new posts in 24 hours per member, homes and searches together (Boris, 27 Dec 2026).
 * Each one goes to the Telegram group. Putting a closed post back up counts, and deleting one doesn't give it back.
 */
export const MAX_NEW_POSTS_A_DAY = 5;

export const TOO_MANY_NEW_POSTS = `You’ve put up ${MAX_NEW_POSTS_A_DAY} posts in the last 24 hours. Please wait a little before the next one.`;

/** Home seekers need to know this first, so a home can't be saved without it. */
export const HOME_CAPACITY_REQUIRED = "Choose how many people your home suits.";
export const NEIGHBOURHOOD_REQUIRED = "Choose your neighbourhood.";

/** Human-readable stay limits shared by cards, listings and the post preview. */
export function stayLengthLabel(min: number | null, max: number | null): string {
  if (min !== null && max !== null && min !== max) return `${min} to ${max} nights`;
  const length = min ?? max;
  if (length === null) return "Any length";
  const prefix = min !== null && max !== null ? "" : min !== null ? "At least " : "Up to ";
  return `${prefix}${length} ${length === 1 ? "night" : "nights"}`;
}

export const LISTING_PAST_START_MESSAGE = "Choose a start date that has not passed.";

export function validNewListingDates(block: { start: string }, now: Date): boolean {
  return toDayNumber(block.start) >= todayInBerlin(now);
}
