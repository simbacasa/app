import type { StickerPreferences } from "./profile-sticker";
import type { MatchNotificationConnection } from "./match-notification-preference";

export type PublishingKind = "search" | "offer";

export type PublishingRequirement = { title: string; message: string; action?: { href: string; label: string } };

export type PublishingEntry =
  | { requirement: PublishingRequirement }
  | { limit: { title: string; message: string } }
  | { ready: { ownerId: string; member?: { name: string | null; image: string | null; profileSticker: StickerPreferences | null }; path: string; hasDirectContact: boolean; notificationConnection?: MatchNotificationConnection; searchAlerts?: { email: boolean; telegram: boolean; telegramLinked?: boolean }; aiEnabled: boolean; telegramListingSharing?: boolean; ownPlaces: { id: number; title: string; city: string }[] } };
