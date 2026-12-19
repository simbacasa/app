export const launchEvents = [
  "invitation_telegram", "invitation_personal", "application_started",
  "application_submitted", "joining_checkout_started",
  "membership_checkout_monthly", "membership_checkout_annual", "membership_higher_contribution",
  "membership_annual_happy", "membership_annual_mighty", "membership_annual_custom",
  "listing_published", "membership_reactivated", "membership_interval_change_scheduled",
  "successful_home_connection",
] as const;
export type LaunchEvent = typeof launchEvents[number];

/** Applications can supply only an event name. No member, post or billing properties. */
export function trackLaunchEvent(name: LaunchEvent) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("simbacasa:launch-event", { detail: name }));
}
