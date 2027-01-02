import { offerTitleLength } from "./offer-title";

/** Shorter than a home's title, because a seeker's card has less room beside the sticker. */
export const SEARCH_TITLE_LIMIT = 50;
export const SEARCH_TITLE_TOO_LONG = "Please shorten your title to 50 characters or fewer.";

export function searchTitleExceedsLimit(title: string): boolean {
  return offerTitleLength(title) > SEARCH_TITLE_LIMIT;
}
