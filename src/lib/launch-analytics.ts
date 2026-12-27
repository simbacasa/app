import { analyticsAllowed } from "./site-analytics";

export const launchEvents = [
  "application_started",
  "application_submitted", "joining_checkout_started",
  "membership_checkout_annual",
  "membership_annual_happy", "membership_annual_mighty", "membership_annual_custom",
  "listing_published", "membership_reactivated", "membership_interval_change_scheduled",
  "successful_home_connection",
] as const;
export type LaunchEvent = typeof launchEvents[number];

/** Events wait here, in memory only, until the analytics frame can take them. */
export const waitingEvents: LaunchEvent[] = [];

/** Applications can supply only an event name. No member, post or billing properties. */
export function trackLaunchEvent(name: LaunchEvent) {
  if (!analyticsAllowed()) return;
  waitingEvents.push(name);
  window.dispatchEvent(new Event("simbacasa:launch-event"));
}

const identityStartedKey = "simbacasa:analytics-identity-started";

/** Didit and Stripe run the check on their own site, so a note in this tab lets us count it once when the person is back. */
export function noteIdentityStarted() {
  if (!analyticsAllowed()) return;
  try { sessionStorage.setItem(identityStartedKey, "1"); } catch { /* Storage is optional. */ }
}

export function forgetIdentityStarted() {
  try { sessionStorage.removeItem(identityStartedKey); } catch { /* Storage is optional. */ }
}

export function trackHostedIdentityFinished() {
  try { if (!sessionStorage.getItem(identityStartedKey)) return; } catch { return; }
  trackApplicationSubmitted();
}

export function trackApplicationSubmitted() {
  forgetIdentityStarted();
  trackLaunchEvent("application_submitted");
}
