/**
 * The one wording of the free period, used everywhere it appears so the
 * pages can't drift apart. Rules: src/lib/publishing-rights.ts.
 * It describes today (free) and what changes once memberships begin.
 */
import { formatDay, todayInBerlin } from "./dates";
import { chargingStartDay } from "./publishing-rights";

/**
 * Boris, 8 Dec 2026: said publicly that posting is free for the first six
 * weeks after launch. The exact date comes from CHARGING_STARTS once he
 * approves it; it is never written here.
 */
export const LAUNCH_OFFER =
  "Posting a home or a home search is free for the first 6 weeks after launch.";

export const LAUNCH_OFFER_SMALL_PRINT =
  "After that, posting something new or changing a post needs a membership. Posts you've put up stay live through their dates, even after your membership year ends. Taking a post down is always free.";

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

/**
 * The free-period sentence for today: the exact date while it's ahead, the
 * six-week promise while no date is set, and plain words once charging runs.
 */
export function freePeriodText(now: Date = new Date(), startDay: number | null = chargingStartDay()): string {
  if (startDay !== null && todayInBerlin(now) >= startDay) {
    return "Posting a home or a home search needs a membership.";
  }
  return chargingNotice(now, startDay) ?? LAUNCH_OFFER;
}
