export type DraftSnapshot = Record<string, unknown>;
export type DraftRevision = { id: string; version: number };
export type AccountDraft = DraftRevision & { snapshot: DraftSnapshot };

/** Where My Posts lists the drafts of each kind. */
export const draftsAnchor = { offer: "drafts-offer", search: "drafts-search" } as const;

export function draftHref(kind: "offer" | "search", id: string) {
  return `${kind === "offer" ? "/new" : "/requests/new"}?draft=${encodeURIComponent(id)}`;
}
