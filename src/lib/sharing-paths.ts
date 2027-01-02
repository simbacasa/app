import { skyPalettes } from "./atmospheric-palette";

export const sharingFormats = {
  landscape: { width: 1200, height: 630 },
  portrait: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
  /** For our own public page, which writes the text itself. */
  page: { width: 1080, height: 1040 },
} as const;

/** Raise this when the design changes, so chats fetch the new picture and prepared ones aren't reused. */
export const sharingDesign = 8;

export type SharingFormat = keyof typeof sharingFormats;
export type PersonalArtwork = "photo" | "lion";

/** What people can choose behind a shared post. The first is the one to start with: our page's beige without a city. */
export const sharingSkies = ["plain", "day", "sunset"] as const;

/** What a shared post says about itself, before and after its city. */
export const sharingSentence = {
  offer: ["My home in", "is available"], search: ["I’m looking for a home in", ""],
} as const;

/** Upper sky, horizon and clouds. Plain is our page's own beige. Sunrise is no longer offered, but links shared with it keep it. */
export const sharingSkyColours = {
  plain: ["#f1e6d2", "#f1e6d2", "#f1e6d2"],
  sunrise: ["#f7dda6", "#f3ad6c", "#fff0d2"], day: skyPalettes.day, sunset: skyPalettes.sunset,
} as const satisfies Record<string, readonly [string, string, string]>;
export type SharingSky = keyof typeof sharingSkyColours;

/** The sky travels in the link itself. Without one it is plain. */
export function sharingSky(value: unknown): SharingSky {
  return typeof value === "string" && Object.hasOwn(sharingSkyColours, value) ? value as SharingSky : sharingSkies[0];
}

export function sharingImagePath(post: string, format: SharingFormat, sky: SharingSky, version?: number) {
  return `/api/sharing${post}/${format}?sky=${sky}${version === undefined ? "" : `&v=${version}-${sharingDesign}`}`;
}
