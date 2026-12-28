import type { EmailScenario } from "./render";

type Artwork = { path: string; width: number; inline?: boolean };

const mailbox = { path: "brand/application-journey/email-poster.png", width: 300, inline: true };
const openDoor = { path: "brand/activation/berghain-welcome-poster.png", width: 300 };
const calendar = { path: "icons/listing-information/dates.png", width: 40 };
const seal = { path: "brand-mark.png", width: 48 };

export const emailArtwork: Partial<Record<EmailScenario, Artwork>> = {
  "verify-email": mailbox,
  "shared-invitation-verify": mailbox,
  "application-followup": { path: "brand/application-journey/waiting-poster.png", width: 300, inline: true },
  "identity-retry": { path: "brand/application-journey/identity-poster.png", width: 300, inline: true },
  "id-photos-expired": { path: "brand/application-journey/identity-poster.png", width: 300, inline: true },
  "invitation-request": { path: "brand/application-journey/invitation-poster.png", width: 300, inline: true },
  "stay-recorded": openDoor,
  "stay-cancelled": calendar,
  "stay-changed": calendar,
  "stay-denied": calendar,
  "stay-question": openDoor,
  "stay-answer": calendar,
  "stay-added": openDoor,
  "home-outcome": calendar,
  "search-outcome": { path: "icons/navigation/explore.png", width: 48 },
  "review-invite": openDoor,
  "review-reminder": openDoor,
  "review-written": openDoor,
  "review-out": openDoor,
  "review-question": seal,
  "review-decision": seal,
  "launch-ending": openDoor,
  "launch-ended": openDoor,
  "shared-invitation": { path: "brand/application-journey/invitation-poster.png", width: 300, inline: true },
  "ready-to-join": { path: "brand/activation/berlin-key-poster.png", width: 300, inline: true },
  "telegram-group": openDoor,
  "search-alert": { path: "brand/email/search-alert-noticeglobe.png", width: 320 },
  "membership-reactivated": openDoor,
  "renewal-reminder-30": seal,
  "renewal-reminder-7": seal,
  "renewal-recovered": seal,
  "membership-continued": seal,
  "payment-receipt": seal,
  "joining-receipt": seal,
  "card-expiring": seal,
  "posts-grace": calendar,
  "posts-restored": openDoor,
  "account-restored": openDoor,
  "post-restored": openDoor,
  "reactivated-combined-offer": openDoor,
  "reactivated-combined-search": { path: "icons/navigation/explore.png", width: 48 },
  "membership-contract": { path: "icons/listing-information/document.png", width: 40 },
  "cancellation-confirmed": { path: "icons/listing-information/document.png", width: 40 },
};

export function emailArtworkUrl(emailAssetBase: string, path: string) {
  // The brand email directory and approved website artwork are siblings in both the site
  // and the offline review export.
  const relative = path.startsWith("brand/email/") ? path.slice("brand/email/".length) : `../../${path}`;
  if (!emailAssetBase) return `/${path}`;
  if (emailAssetBase.startsWith("https://")) return new URL(relative, `${emailAssetBase}/`).href;
  return `${emailAssetBase}/${relative}`;
}
