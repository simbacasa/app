export const OFFER_TITLE_LIMIT = 70;
export const OFFER_TITLE_TOO_LONG = "Please shorten your title to 70 characters or fewer.";

export function offerTitleLength(title: string): number {
  return Array.from(title.trim()).length;
}

export function offerTitleExceedsLimit(title: string, previousTitle?: string): boolean {
  return title.trim() !== previousTitle && offerTitleLength(title) > OFFER_TITLE_LIMIT;
}

/** Generated suggestions can be shortened before the member sees or edits them. */
export function shortenGeneratedOfferTitle(title: string): string {
  const clean = title.trim();
  if (offerTitleLength(clean) <= OFFER_TITLE_LIMIT) return clean;
  const prefix = Array.from(clean).slice(0, OFFER_TITLE_LIMIT).join("");
  const wholeWords = prefix.replace(/\s+\S*$/, "").trim();
  return offerTitleLength(wholeWords) >= OFFER_TITLE_LIMIT / 2 ? wholeWords : prefix.trimEnd();
}
