export const matchNotificationModes = ["instant", "daily", "off"] as const;
export type MatchNotificationMode = (typeof matchNotificationModes)[number];
export const matchNotificationTransports = ["email", "telegram"] as const;
export type MatchNotificationTransport = (typeof matchNotificationTransports)[number];

export const matchNotificationSelections = [...matchNotificationTransports, "both"] as const;
export type MatchNotificationSelection = (typeof matchNotificationSelections)[number];

export function selectedNotificationChannels(selection?: MatchNotificationSelection | null): readonly MatchNotificationTransport[] {
  return selection === "both" ? matchNotificationTransports : selection ? [selection] : [];
}

export type MatchNotificationConnection = {
  connected: boolean;
  href?: string;
  label?: string;
};
