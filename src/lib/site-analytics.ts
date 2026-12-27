export const analyticsOrigin = "https://simbacasa.com";
export const analyticsConsentKey = "simbacasa:analytics-consent:v1";
export const analyticsClientKey = "simbacasa:analytics-client:v1";

export const publicPages: Record<string, string> = {
  "/": "Home", "/about": "About", "/house-rules": "House Rules",
  "/membership": "Membership", "/legal": "Legal information",
  "/withdrawal-information": "Withdrawal information",
};

export function eligiblePage(path: string, search: URLSearchParams) {
  if (!Object.hasOwn(publicPages, path)) return null;
  if (path === "/membership" && (search.has("paid") || search.has("checkout") || search.has("session_id"))) return null;
  return { path, title: publicPages[path] };
}

/** The visitor's saved choice. Without storage we can't tell, so the answer is no. */
export function analyticsAllowed() {
  try { return typeof window !== "undefined" && localStorage.getItem(analyticsConsentKey) === "allow"; } catch { return false; }
}

export function productionAnalyticsId(host: string) {
  const id = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  if (host !== "simbacasa.com" || process.env.NODE_ENV !== "production"
    || process.env.NEXT_PUBLIC_VERCEL_ENV !== "production" || !id || !/^G-[A-Z0-9]+$/.test(id)) return null;
  return id;
}
