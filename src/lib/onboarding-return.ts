/** Keep only same-site destinations that can be resumed after onboarding. */
export function onboardingReturnPath(value: string | null | undefined): string | null {
  if (!value || value.length > 2000 || !/^\/(?![\/\\])/.test(value) || /[\\\u0000-\u0020\u007f]/.test(value)) return null;
  try {
    const base = "https://simbacasa.invalid";
    const url = new URL(value, base);
    if (url.origin !== base || url.pathname.startsWith("//")
      || /^\/(?:join|verify|sign-in|members-only|api)(?:\/|$)/.test(url.pathname)) return null;
    return url.pathname === "/" && !url.search && !url.hash ? null : url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}

/** Only the two publishing windows can be resumed directly after sign-in. */
export function publishingReturnPath(value: string | null | undefined): string | null {
  const path = onboardingReturnPath(value);
  return path && /^\/(?:new|requests\/new)(?:[?#]|$)/.test(path) ? path : null;
}


/** Recover a deep link carried by a sign-in request from the verification screen. */
export function verificationReturnDestination(value: string | null | undefined): string | null {
  if (typeof value !== "string" || value.length > 2000 || !value.startsWith("/verify?")) return null;
  return onboardingReturnPath(new URLSearchParams(value.slice("/verify?".length)).get("next"));
}

export const joiningWelcomeCookie = "simbacasa-joining-welcome";
export const joiningActivationPath = "/join/activate";

/** An expired sign-in session can resume joining without losing the checkout language. */
export function joiningActivationReturnPath(value: string | null | undefined): string | null {
  if (!value || value.length > 2000 || !/^\/join\/activate(?:\?|$)/.test(value)) return null;
  const url = new URL(value, "https://simbacasa.invalid");
  if (url.pathname !== "/join/activate") return null;
  const query = new URLSearchParams();
  const status = url.searchParams.get("status");
  const language = url.searchParams.get("lang");
  const next = onboardingReturnPath(url.searchParams.get("next"));
  if (status === "return" || status === "cancelled" || status === "pending" || status === "activated") query.set("status", status);
  if (language === "en" || language === "de") query.set("lang", language);
  if (next) query.set("next", next);
  return query.size ? `/join/activate?${query}` : "/join/activate";
}
