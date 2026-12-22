export const sharingFormats = {
  landscape: { width: 1200, height: 630 },
  portrait: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
} as const;

export type SharingFormat = keyof typeof sharingFormats;
export type PersonalArtwork = "photo" | "lion";

export function sharingImagePath(post: string, format: SharingFormat, version?: number) {
  return `/api/sharing${post}/${format}${version === undefined ? "" : `?v=${version}`}`;
}
