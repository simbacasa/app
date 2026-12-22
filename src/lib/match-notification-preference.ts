export const matchNotificationModes = ["instant", "daily", "off"] as const;
export type MatchNotificationMode = (typeof matchNotificationModes)[number];
export const matchNotificationTransports = ["email", "telegram"] as const;
export type MatchNotificationTransport = (typeof matchNotificationTransports)[number];

export type MatchNotificationConnection = {
  connected: boolean;
  href?: string;
  label?: string;
};
