import type { PostKind } from "./post-limits";

export type { PostKind };

/** Names a saved post, such as "offer-12". A post that was deleted only has its place on the list left: "removed-7". */
export const savedPostKey = (kind: PostKind | "removed", id: number) => `${kind}-${id}`;

export function readSavedPostKey(value: unknown) {
  const [, kind, digits] = typeof value === "string" ? /^(offer|search|removed)-(\d{1,10})$/.exec(value) ?? [] : [];
  const id = Number(digits);
  return kind && id <= 2_147_483_647 ? { kind: kind as PostKind | "removed", id } : null;
}

export const savedPostsHref = "/explore?tab=saved";
