export const homeSharingGuidePath = "/safe-home-sharing";

export const homeSharingGuideName = {
  en: "Home Sharing Guide",
  de: "Leitfaden zum Wohnen und Teilen",
} as const;

export function homeSharingGuideHref(locale: keyof typeof homeSharingGuideName) {
  return locale === "de" ? `${homeSharingGuidePath}?lang=de` : homeSharingGuidePath;
}
