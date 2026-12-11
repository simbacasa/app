const KEY = "simbacasa:membership-draft";
const DAY = 86_400_000;

export function savePublishingDraft(values: object, path = location.pathname + location.search) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({
      path, savedAt: Date.now(), values,
    }));
  } catch {
    // The form remains mounted if browser storage is unavailable.
  }
}

export function readPublishingDraft(): { path: string; values: Record<string, unknown> } | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (typeof draft?.savedAt === "number" && Date.now() - draft.savedAt > DAY) {
      clearPublishingDraft();
      return null;
    }
    if (!draft || typeof draft.path !== "string" || typeof draft.savedAt !== "number"
      || !draft.values || typeof draft.values !== "object") return null;
    const url = new URL(draft.path, location.origin);
    if (url.origin !== location.origin || !/^\/(?:post|new|requests\/new|(?:listing|requests)\/\d+\/edit)$/.test(url.pathname)) return null;
    return { path: url.pathname + url.search, values: draft.values };
  } catch {
    return null;
  }
}

export function clearPublishingDraft() {
  try { sessionStorage.removeItem(KEY); } catch { /* Storage is optional. */ }
}
