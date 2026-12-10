import { postFormHref, postPrefillQuery, searchPostHref } from "./post-prefill";

/**
 * The in-between screen visitors see when they tap a member-only item in the
 * bottom bar. Where they were heading is passed as a key, never as a URL, so
 * /members-only can't be used to send anyone off-site.
 */
export const MEMBER_GATES = {
  post: { path: "/post", line: "Sign in to post a home or a search." },
  "my-posts": { path: "/my-listings", line: "Sign in to see your posts." },
  profile: { path: "/profile", line: "Sign in to see your profile." },
  share: { path: "/new", line: "Sign in to share your home." },
  search: { path: "/requests/new", line: "Sign in to post a public home search." },
} as const;

export type GateKey = keyof typeof MEMBER_GATES;

export function isGateKey(value: unknown): value is GateKey {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(MEMBER_GATES, value);
}

/** Where the bottom bar sends a visitor for this item. */
export function gateHref(key: GateKey): string {
  return `/members-only?to=${key}`;
}

/**
 * For a visitor: sign in, then the post form filled in. "share" is Share a
 * home's pop-up; "search" is Post this search under the results.
 */
export function prefillGateHref(key: "share" | "search", prefill: URLSearchParams | Record<string, string | string[] | undefined>): string {
  const q = postPrefillQuery(prefill);
  return `/members-only?to=${key}${q ? `&${q}` : ""}`;
}

/** Where "Say hello" sends a visitor: sign in, then back to this home. */
export function contactGateHref(listingId: number): string {
  return `/members-only?to=listing-${listingId}`;
}

/** A home's page, from "listing-<id>"; digits only, so it stays on SimbaCasa. */
export function searchContactGateHref(id: number): string {
  return `/members-only?to=request-${id}`;
}

function listingPath(key: unknown): string | null {
  const m = typeof key === "string" ? /^listing-([1-9]\d{0,9})$/.exec(key) : null;
  if (m) return `/listing/${m[1]}`;
  const search = typeof key === "string" ? /^request-([1-9]\d{0,9})$/.exec(key) : null;
  return search ? `/requests/${search[1]}` : null;
}

/**
 * The sign-in link for a gate, returning to an internal page only. New
 * people sign in with Telegram too, and /join carries `next` through their
 * application to the page they were heading for.
 */
export function gateLinks(
  key: unknown, extra: Record<string, string | string[] | undefined> = {},
): { key: GateKey | null; line: string; path: string; signIn: string } {
  const listing = listingPath(key);
  const gate = isGateKey(key) ? MEMBER_GATES[key]
    : listing ? { path: listing, line: "Sign in to write to this member." } : null;
  // Share a home carries its checked quick-start values on to the post form.
  const path = key === "share" ? postFormHref(extra)
    : key === "search" ? searchPostHref(extra) : gate?.path ?? "/";
  const next = new URLSearchParams({ next: path }).toString();
  return {
    key: isGateKey(key) ? key : null,
    line: gate?.line ?? "Sign in to continue.",
    path,
    signIn: `/sign-in?${next}`,
  };
}
