export type DraftSnapshot = Record<string, unknown>;
export type DraftRevision = { id: string; version: number };
export type AccountDraft = DraftRevision & { snapshot: DraftSnapshot };

export function draftHref(kind: "offer" | "search", id: string) {
  return `${kind === "offer" ? "/new" : "/requests/new"}?draft=${encodeURIComponent(id)}`;
}
