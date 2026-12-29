import { searchAlertPanorama } from "./search-alert-art";
import type { EmailDesign, EmailScenario } from "./render";

export type Artwork = { path: string; width: number };

/** Drawn by scripts/email-scenes. */
const scene = (name: string): Artwork => ({ path: `brand/email/scene-${name}.png`, width: 405 });
const seal = { path: "brand-mark.png", width: 48 };
const document = { path: "icons/listing-information/document.png", width: 40 };

// Emails without a picture bring bad news or record a legal declaration.
export const emailArtwork: Partial<Record<EmailScenario, Artwork>> = {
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
  "home-outcome": scene("found-someone"),
  "search-outcome": scene("found-home"),
  "review-invite": scene("application"),
  "review-reminder": scene("application"),
  "review-written": scene("letter-waiting"),
  "review-out": scene("letter-home"),
  "review-question": seal,
  "review-decision": seal,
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
  "cancellation-confirmed": document,
};

/** The picture above the headline. A search alert shows the city of its homes. */
export function emailPicture({ scenario, searchAlert }: EmailDesign): Artwork | undefined {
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
