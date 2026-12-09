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

/**
 * The sign-in link for a gate, returning to an internal page only. New
 * people sign in with Telegram too, and /join carries `next` through their
 * application to the page they were heading for.
 */
export function gateLinks(key: unknown): { key: GateKey | null; line: string; path: string; signIn: string } {
  const gate = isGateKey(key) ? MEMBER_GATES[key] : null;
  const path = gate?.path ?? "/";
  const next = new URLSearchParams({ next: path }).toString();
  return {
    key: isGateKey(key) ? key : null,
    line: gate?.line ?? "Sign in to continue.",
    path,
    signIn: `/sign-in?${next}`,
  };
}
