import { fromDayNumber, todayInBerlin, toDayNumber } from "./dates";

/**
 * Posting rules, kept apart from listings.ts so the browser can import them
 * without pulling in the database code.
 */

/**
 * At most this many homes live at once per member: agreed with Boris, to stop
 * one person filling the board. Taken, archived and hidden ones don't count.
 */
export const MAX_ACTIVE_LISTINGS = 2;

/** What every member who posts a place agrees to. Boris's wording to adjust. */
export const FAIR_RENT_PLEDGE =
  "I'm asking a fair price: no more than what the place costs me, plus a fair share of bills and furniture. I won't make a profit on someone who needs a home.";

export const TOO_MANY_LISTINGS =
  `You can have ${MAX_ACTIVE_LISTINGS} homes up at once. Mark one as taken or take one down first. Home searches don't count towards this.`;


/** Human-readable stay limits shared by cards, listings and the post preview. */
export function stayLengthLabel(min: number | null, max: number | null): string {
  if (min !== null && max !== null && min !== max) return `${min} to ${max} nights`;
  const length = min ?? max;
  if (length === null) return "Any length";
  const prefix = min !== null && max !== null ? "" : min !== null ? "At least " : "Up to ";
  return `${prefix}${length} ${length === 1 ? "night" : "nights"}`;
}

/** The last checkout is one calendar year after the listing was created, Berlin time. */
export function listingDateLimit(createdAt: Date): string {
  const [year, month, day] = fromDayNumber(todayInBerlin(createdAt)).split("-").map(Number);
  const lastDayOfMonth = new Date(Date.UTC(year + 1, month, 0)).getUTCDate();
  return new Date(Date.UTC(year + 1, month - 1, Math.min(day, lastDayOfMonth))).toISOString().slice(0, 10);
}

export const LISTING_DATE_LIMIT_MESSAGE = "Choose dates within one year of posting this home.";

export function validNewListingDates(block: { start: string; end: string }, now: Date): boolean {
  return toDayNumber(block.start) >= todayInBerlin(now) && block.end <= listingDateLimit(now);
}
