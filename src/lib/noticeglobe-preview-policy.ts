export const NOTICEGLOBE_PREVIEW_LIMIT = 10;

/** Pick one shared pool before rendering either tab. */
export function noticeGlobePreviewIds(posts: ReadonlyArray<{ kind: "home" | "search"; id: number; at: number }>) {
  return new Set([...posts]
    .sort((a, b) => b.at - a.at || b.id - a.id || a.kind.localeCompare(b.kind))
    .slice(0, NOTICEGLOBE_PREVIEW_LIMIT)
    .map(({ kind, id }) => `${kind}:${id}`));
}
