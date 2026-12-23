export const matchNotificationModes = ["instant", "daily", "off"] as const;
export type MatchNotificationMode = (typeof matchNotificationModes)[number];
export const matchNotificationTransports = ["email", "telegram"] as const;
export type MatchNotificationTransport = (typeof matchNotificationTransports)[number];

export const matchNotificationSelections = [...matchNotificationTransports, "both"] as const;
export type MatchNotificationSelection = (typeof matchNotificationSelections)[number];

export function selectedNotificationChannels(selection?: MatchNotificationSelection | null): readonly MatchNotificationTransport[] {
  return selection === "both" ? matchNotificationTransports : selection ? [selection] : [];
}

/** Shown next to the choice and stored with it. Change the text here and new records keep the new wording. */
export const SEARCH_ALERT_CONSENT = "By saving, you agree that SimbaCasa sends you new homes matching this search, as often and through the channels you choose here. You can turn this off at any time in My Posts or through the link in every alert.";

export type MatchNotificationConnection = {
  connected: boolean;
  href?: string;
  label?: string;
};
