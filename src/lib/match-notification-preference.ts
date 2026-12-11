export const matchNotificationModes = ["instant", "daily", "off"] as const;
export type MatchNotificationMode = (typeof matchNotificationModes)[number];

export type MatchNotificationConnection = {
  connected: boolean;
  href?: string;
  label?: string;
};
