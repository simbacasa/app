export const SOCIAL_SITES: Record<string, string> = {
  "instagram.com": "Instagram",
  "facebook.com": "Facebook",
  "linkedin.com": "LinkedIn",
  "x.com": "X",
  "twitter.com": "X",
  "tiktok.com": "TikTok",
  "threads.net": "Threads",
  "threads.com": "Threads",
  "bsky.app": "Bluesky",
  "youtube.com": "YouTube",
};

export const SOCIAL_LINK_ERROR = "Enter a valid website or social media link.";

function siteOf(host: string): string | null {
  const bare = host.toLowerCase().replace(/^(www\.|m\.)/, "");
  return Object.hasOwn(SOCIAL_SITES, bare) ? bare : null;
}

/**
 * Normalise what a member typed: the link to store, null when empty, or an
 * error message when it isn't an accepted profile link.
 */
export function normaliseSocialLink(input: string | null | undefined): { url: string | null } | { error: string } {
  const raw = (input ?? "").trim();
  if (!raw) return { url: null };
  const handle = raw.match(/^@?([A-Za-z0-9._]{1,30})$/);
  // "@name" or "name" (no dot, so "instagram.com/x" isn't mistaken for one).
  if (handle && (raw.startsWith("@") || !raw.includes("."))) {
    return { url: `https://www.instagram.com/${handle[1]}/` };
  }
  const parsed = normaliseApplicationSocialLink(raw);
  if ("error" in parsed || !parsed.url) return { error: SOCIAL_LINK_ERROR };
  const url = new URL(parsed.url);
  if (siteOf(url.hostname)) url.protocol = "https:";
  url.hash = "";
  return { url: url.toString() };
}

export const APPLICATION_SOCIAL_LINK_MAX = 200;
export const APPLICATION_SOCIAL_LINK_ERROR = "Enter a valid website or social media link.";

export function normaliseApplicationSocialLink(input: string | null): { url: string | null } | { error: string } {
  const raw = input?.trim() ?? "";
  if (!raw) return { url: null };
  const error = { error: APPLICATION_SOCIAL_LINK_ERROR };
  if (raw.length > APPLICATION_SOCIAL_LINK_MAX || /[\s\\]/.test(raw)) return error;

  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const publicHostname = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:[a-z]{2,}|xn--[a-z0-9-]+)$/i;
    if (url.username || url.password || url.port || !publicHostname.test(url.hostname)) return error;
    if (siteOf(url.hostname) && url.pathname === "/") return error;
    return { url: url.toString() };
  } catch {
    return error;
  }
}

/** "Instagram", "LinkedIn"… for a stored link; null if it isn't one we accept (shown as nothing). */
export function socialLabel(stored: string | null): string | null {
  if (!stored) return null;
  try {
    const url = new URL(stored);
    if (!/^https?:$/.test(url.protocol) || "error" in normaliseApplicationSocialLink(stored)) return null;
    const site = siteOf(url.hostname);
    return site ? SOCIAL_SITES[site] : url.hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}
