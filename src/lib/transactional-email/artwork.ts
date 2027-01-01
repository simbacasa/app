import { searchAlertPanorama } from "./search-alert-art";
import type { EmailDesign, EmailScenario } from "./render";

export type Artwork = { path: string; width: number };

/** Drawn by scripts/email-scenes. */
const scene = (name: string): Artwork => ({ path: `brand/email/scene-${name}.png`, width: 405 });

// Serious news gets one of the quiet scenes, which have no lion.
export const emailArtwork: Record<EmailScenario, Artwork> = {
  "search-alert": { path: "brand/email/search-alert-noticeglobe.png", width: 405 },
  "verify-email": scene("email"),
  "shared-invitation-verify": scene("email"),
  "application-followup": scene("waiting"),
  "identity-retry": scene("photo-booth"),
  "id-photos-expired": scene("photo-booth"),
  "ready-to-join": scene("key"),
  "telegram-group": scene("telegram-group"),
  "invitation-request": scene("invitation"),
  "shared-invitation": scene("invitation"),
  "stay-recorded": scene("keys"),
  "stay-added": scene("keys"),
  "stay-question": scene("who-is-it"),
  "stay-changed": scene("dates-changed"),
  "stay-cancelled": scene("dates-cancelled"),
  "stay-denied": scene("dates-open"),
  "stay-answer": scene("dates-open"),
  "house-guide": scene("keys"),
  "house-guide-note": scene("letter-home"),
  "home-outcome": scene("found-someone"),
  "search-outcome": scene("found-home"),
  "review-invite": scene("application"),
  "review-reminder": scene("application"),
  "review-written": scene("letter-waiting"),
  "review-out": scene("letter-home"),
  "posts-grace": scene("dates-running"),
  "posts-restored": scene("home-online"),
  "post-restored": scene("home-online"),
  "reactivated-combined-offer": scene("home-online"),
  "reactivated-combined-search": scene("search-online"),
  "membership-reactivated": scene("welcome-back"),
  "membership-continued": scene("welcome-back"),
  "account-restored": scene("welcome-back"),
  "account-inactive": scene("at-home"),
  "launch-ending": scene("next-chapter"),
  "launch-ended": scene("next-chapter"),
  "payment-receipt": scene("thanks"),
  "joining-receipt": scene("thanks"),
  "renewal-recovered": scene("thanks"),
  "renewal-reminder-30": scene("one-date"),
  "renewal-reminder-7": scene("one-date"),
  "card-expiring": scene("one-date"),
  "membership-contract": scene("new-member"),
  "payment-failed": scene("quiet-desk"),
  "payment-failed-reminder": scene("quiet-desk"),
  "renewal-confirmation-required": scene("quiet-desk"),
  "cancellation-received": scene("quiet-letterbox"),
  "cancellation-confirmed": scene("quiet-letterbox"),
  "withdrawal-received": scene("quiet-letterbox"),
  "refund-confirmed": scene("quiet-letterbox"),
  "membership-ending": scene("quiet-house"),
  "membership-ended-posts": scene("quiet-house"),
  "unpaid-ended": scene("quiet-house"),
  "payment-returned": scene("quiet-house"),
  "posts-paused": scene("quiet-board"),
  "post-hidden": scene("quiet-board"),
  "membership-removed": scene("quiet-room"),
  "account-suspended": scene("quiet-room"),
  "application-declined": scene("quiet-room"),
  "review-question": scene("quiet-room"),
  "review-decision": scene("quiet-room"),
};

/** The picture above the headline. A search alert shows the city of its homes. */
export function emailPicture({ scenario, searchAlert }: EmailDesign): Artwork {
  return searchAlert && scenario === "search-alert"
    ? { path: `brand/email/${searchAlertPanorama(searchAlert).file}`, width: 405 } : emailArtwork[scenario];
}

export function emailArtworkUrl(emailAssetBase: string, path: string) {
  // The brand email directory and approved website artwork are siblings in both the site
  // and the offline review export.
  const relative = path.startsWith("brand/email/") ? path.slice("brand/email/".length) : `../../${path}`;
  if (!emailAssetBase) return `/${path}`;
  if (emailAssetBase.startsWith("https://")) return new URL(relative, `${emailAssetBase}/`).href;
  return `${emailAssetBase}/${relative}`;
}
