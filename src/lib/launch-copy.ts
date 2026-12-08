/**
 * The one wording of the free period, used everywhere it appears so the
 * pages can't drift apart. Rules: src/lib/publishing-rights.ts.
 * It describes today (free) and what changes once memberships begin.
 */
import { formatDay, todayInBerlin } from "./dates";
import { chargingStartDay } from "./publishing-rights";

export const LAUNCH_OFFER =
  "Posting your home or your search is free while we get started. We'll tell you well before that changes.";

export const LAUNCH_OFFER_SMALL_PRINT =
  "Once memberships begin, posting something new or changing a post needs one. Posts shared before charging can run until their dates pass. Home offers published with a membership pause if it expires. Taking a post down is always free.";

/**
 * Advance notice of paid publishing (Boris, 7 Dec 2026: the community is told
 * before charging begins). Once CHARGING_STARTS is set to a future date, every
 * page that shows the free-period copy also names the date. Null while no date
 * is set or once charging has started.
 */
export function chargingNotice(now: Date = new Date(), startDay: number | null = chargingStartDay()): string | null {
  if (startDay === null || todayInBerlin(now) >= startDay) return null;
  return `Paid publishing starts on ${formatDay(startDay)}. Until then, posting and editing stay free.`;
}
