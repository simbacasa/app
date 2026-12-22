const KEY = "simbacasa:membership-draft";
const DAY = 86_400_000;

export type PendingPublication = { endpoint: "/api/listings" | "/api/requests"; payload: string; key: string };

export function savePublishingDraft(values: object, path = location.pathname + location.search, ownerId?: string, pending?: PendingPublication) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({
      path, ownerId, savedAt: Date.now(), values, pending,
    }));
    return true;
  } catch {
    // The form remains mounted if browser storage is unavailable.
    return false;
  }
}

export function readPublishingDraft(ownerId?: string): { path: string; values: Record<string, unknown>; pending?: PendingPublication } | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (typeof draft?.savedAt === "number" && Date.now() - draft.savedAt > DAY) {
      clearPublishingDraft();
      return null;
    }
    if (!draft || typeof draft.path !== "string" || typeof draft.savedAt !== "number"
      || !draft.values || typeof draft.values !== "object") return null;
    if (ownerId && draft.ownerId && ownerId !== draft.ownerId) return null;
    const url = new URL(draft.path, location.origin);
    if (url.origin !== location.origin || !/^\/(?:post|new|requests\/new|(?:listing|requests)\/\d+\/edit)$/.test(url.pathname)) return null;
    const pending = ownerId && draft.ownerId === ownerId && typeof draft.pending?.payload === "string"
      && typeof draft.pending.key === "string" && ["/api/listings", "/api/requests"].includes(draft.pending.endpoint)
      ? draft.pending as PendingPublication : undefined;
    return { path: url.pathname + url.search, values: draft.values, pending };
  } catch {
    return null;
  }
}

export function clearPublishingDraft() {
  try { sessionStorage.removeItem(KEY); } catch { /* Storage is optional. */ }
}
