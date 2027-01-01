import { todayInBerlin } from "./dates";

/** After four weeks the line says little, so the home simply doesn't show it any more. */
const SHOWN_FOR_DAYS = 28;

/** "today", "yesterday" or "3 days ago", when the host last said that the home is free. */
export function confirmedFree(confirmedAt: Date | string | null | undefined, now = new Date()) {
  if (!confirmedAt) return null;
  const days = Math.max(0, todayInBerlin(now) - todayInBerlin(new Date(confirmedAt)));
  return days > SHOWN_FOR_DAYS ? null : days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
}
