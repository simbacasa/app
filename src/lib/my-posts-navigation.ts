/** Carry a same-site return destination through the overview and its post actions. */
export function myPostsOrigin(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 1500 || !/^\/(?![\/\\])/.test(value) || /[\\\u0000-\u0020\u007f]/.test(value)) return null;
  try {
    const base = "https://simbacasa.invalid";
    const url = new URL(value, base);
    if (url.origin !== base || url.pathname.startsWith("//") ||
      /^\/(?:my-posts|my-listings|api|sign-in|join|verify)(?:\/|$)/.test(url.pathname)) return null;
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}

export function withMyPostsOrigin(href: string, from: unknown) {
  const origin = myPostsOrigin(from);
  if (!origin) return href;
  const url = new URL(href, "https://simbacasa.invalid");
  url.searchParams.set("from", origin);
  return url.pathname + url.search + url.hash;
}

export function postEditorHref(detail: string, from: unknown, context: "detail" | "posts" | "profile", de = false) {
  const url = new URL(withMyPostsOrigin(`${detail}/edit`, from), "https://simbacasa.invalid");
  if (context !== "detail") url.searchParams.set("return", context);
  if (de) url.searchParams.set("lang", "de");
  return url.pathname + url.search;
}

export function postEditorReturn(detail: string, from: unknown, context: unknown, de = false) {
  if (context === "posts") return withMyPostsOrigin(de ? "/my-posts?lang=de" : "/my-posts", from);
  if (context === "profile") return de ? "/profile?lang=de" : "/profile";
  return withMyPostsOrigin(de ? `${detail}?lang=de` : detail, from);
}
