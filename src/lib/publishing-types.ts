import type { MatchNotificationConnection } from "./match-notification-preference";

export type PublishingKind = "search" | "offer";

export type PublishingRequirement = { title: string; message: string; action?: { href: string; label: string } };

export type PublishingEntry =
  | { requirement: PublishingRequirement }
  | { limit: { title: string; message: string } }
  | { ready: { ownerId: string; path: string; hasDirectContact: boolean; notificationConnection?: MatchNotificationConnection; aiEnabled: boolean; ownPlaces: { id: number; title: string; city: string }[] } };
