/**
 * The one wording of the free launch period, used everywhere it appears so the
 * pages can't drift apart. The date always comes from CHARGING_STARTS, so moving
 * it is a change of setting and never of text. Don't write a date or a number of
 * weeks anywhere else. Only the About page says "six weeks" (freeLaunchWeeksText),
 * so CHARGING_STARTS has to be launch day plus six weeks.
 * Rules: src/lib/publishing-rights.ts.
 */
import { chargingStartDay } from "./publishing-rights";
import { todayInBerlin } from "./dates";

const MS_PER_DAY = 86_400_000;

/** The last free day in words, or null when nothing is free (no date set, or charging has started). */
export function lastFreeDay(locale: "en" | "de" = "en", now: Date = new Date(), startDay: number | null = chargingStartDay()): string | null {
  return startDay === null || todayInBerlin(now) >= startDay ? null : launchEnd(startDay, locale);
}

function launchEnd(startDay: number, locale: "en" | "de") {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" })
    .format(new Date((startDay - 1) * MS_PER_DAY));
}

export function freePostingText(locale: "en" | "de" = "en", now?: Date, startDay?: number | null): string | null {
  const day = lastFreeDay(locale, now, startDay);
  if (!day) return null;
  return locale === "de" ? `Bis zum ${day} kannst du kostenlos veröffentlichen.` : `Posting is free until ${day}.`;
}

/** The About page's sentence without a date. It disappears with the free launch, like freePostingText. */
export function freeLaunchWeeksText(locale: "en" | "de" = "en", now?: Date, startDay?: number | null): string | null {
  if (!lastFreeDay(locale, now, startDay)) return null;
  return locale === "de" ? "In den ersten sechs Wochen nach dem Start kannst du kostenlos veröffentlichen." : "Posting is free for the first six weeks after launch.";
}

/**
 * The free launch in the Terms and the membership contract. It has to read well before and after that day,
 * because a contract keeps its wording. Empty when no date is set, because then nothing is free.
 */
export function launchTerms(locale: "en" | "de", startDay: number | null = chargingStartDay()): string {
  if (startDay === null) return "";
  const day = launchEnd(startDay, locale);
  return locale === "de"
    ? `In unserer kostenlosen Startphase bis einschließlich ${day} können berechtigte Mitglieder kostenlos Beiträge veröffentlichen. `
    : `During our free launch, up to and including ${day}, eligible members can post for free. `;
}

export const LAUNCH_POST_EDITS = {
  en: "Posts from our launch stay free. You only need a membership for a new city, a later end date or no end date.",
  de: "Beiträge aus unserer Startphase bleiben kostenlos. Eine Mitgliedschaft brauchst du nur für eine neue Stadt, ein späteres Enddatum oder kein Enddatum.",
};
