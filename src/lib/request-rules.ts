/** Limits for requests that the form needs too. Client-safe. */

/** Characters allowed in a request's note. */
export const REQUEST_NOTE_MAX = 600;

/**
 * At most this many searches live at once per member (spec ch. 07, D10).
 * Found, closed and expired ones don't count.
 */
export const MAX_ACTIVE_SEARCHES = 2;

export const TOO_MANY_SEARCHES =
  "You already have two searches online. Take one offline first.";
