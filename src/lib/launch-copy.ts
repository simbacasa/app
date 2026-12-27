/**
 * The one wording of the free launch period, used everywhere it appears so the
 * pages can't drift apart. The date always comes from CHARGING_STARTS.
 * Rules: src/lib/publishing-rights.ts.
 */
import { chargingStartDay } from "./publishing-rights";
import { todayInBerlin } from "./dates";

const MS_PER_DAY = 86_400_000;

/** The last free day in words, or null when nothing is free (no date set, or charging has started). */
export function lastFreeDay(locale: "en" | "de" = "en", now: Date = new Date(), startDay: number | null = chargingStartDay()): string | null {
  if (startDay === null || todayInBerlin(now) >= startDay) return null;
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" })
    .format(new Date((startDay - 1) * MS_PER_DAY));
}

export function freePostingText(locale: "en" | "de" = "en", now?: Date, startDay?: number | null): string | null {
  const day = lastFreeDay(locale, now, startDay);
  if (!day) return null;
  return locale === "de" ? `Bis zum ${day} kannst du kostenlos veröffentlichen.` : `Posting is free until ${day}.`;
}

export const LAUNCH_POST_EDITS = {
  en: "Posts from our launch stay free. You only need a membership for a new city, a later end date or no end date.",
  de: "Beiträge aus unserer Startphase bleiben kostenlos. Eine Mitgliedschaft brauchst du nur für eine neue Stadt, ein späteres Enddatum oder kein Enddatum.",
};
