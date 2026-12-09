/**
 * The in-between screen visitors see when they tap a member-only item in the
 * bottom bar. Where they were heading is passed as a key, never as a URL, so
 * /members-only can't be used to send anyone off-site.
 */
export const MEMBER_GATES = {
  post: { path: "/post", line: "Sign in to post a home or a search." },
  "my-posts": { path: "/my-listings", line: "Sign in to see your posts." },
  profile: { path: "/profile", line: "Sign in to see your profile." },
} as const;

export type GateKey = keyof typeof MEMBER_GATES;

export function isGateKey(value: unknown): value is GateKey {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(MEMBER_GATES, value);
}

/** Where the bottom bar sends a visitor for this item. */
export function gateHref(key: GateKey): string {
  return `/members-only?to=${key}`;
}

/** Where "Say hello" sends a visitor: sign in, then back to this home. */
export function contactGateHref(listingId: number): string {
  return `/members-only?to=listing-${listingId}`;
}

/** A home's page, from "listing-<id>"; digits only, so it stays on SimbaCasa. */
function listingPath(key: unknown): string | null {
  const m = typeof key === "string" ? /^listing-([1-9]\d{0,9})$/.exec(key) : null;
  return m ? `/listing/${m[1]}` : null;
}

/**
 * The sign-in link for a gate, returning to an internal page only. New
 * people sign in with Telegram too, and /join carries `next` through their
 * application to the page they were heading for.
 */
export function gateLinks(key: unknown): { key: GateKey | null; line: string; path: string; signIn: string } {
  const listing = listingPath(key);
  const gate = isGateKey(key) ? MEMBER_GATES[key]
    : listing ? { path: listing, line: "Sign in to say hello to the host." } : null;
  const path = gate?.path ?? "/";
  const next = new URLSearchParams({ next: path }).toString();
  return {
    key: isGateKey(key) ? key : null,
    line: gate?.line ?? "Sign in to continue.",
    path,
    signIn: `/sign-in?${next}`,
  };
}
