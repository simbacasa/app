import { skyPalettes } from "./atmospheric-palette";

export const sharingFormats = {
  landscape: { width: 1200, height: 630 },
  portrait: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
  /** For our own public page, which writes the text itself. */
  page: { width: 1080, height: 1040 },
} as const;

/** Raise this when the design changes, so chats fetch the new picture and prepared ones aren't reused. */
export const sharingDesign = 6;

export type SharingFormat = keyof typeof sharingFormats;
export type PersonalArtwork = "photo" | "lion";

/** The skies people can choose for a shared post. The first is our teal and the one to start with. */
export const sharingSkies = ["day", "sunrise", "sunset"] as const;
export type SharingSky = typeof sharingSkies[number];

/** What a shared post says about itself, before and after its city. */
export const sharingSentence = {
  offer: ["My home in", "is available"], search: ["I’m looking for a home in", ""],
} as const;

/** Upper sky, horizon and clouds. Sunrise is more golden than on our globe, so it can't be mistaken for sunset. */
export const sharingSkyColours = {
  sunrise: ["#f7dda6", "#f3ad6c", "#fff0d2"], day: skyPalettes.day, sunset: skyPalettes.sunset,
} as const satisfies Record<SharingSky, readonly [string, string, string]>;

/** The sky travels in the link itself. Without one it is our teal. */
export function sharingSky(value: unknown): SharingSky {
  return sharingSkies.find(sky => sky === value) ?? sharingSkies[0];
}

export function sharingImagePath(post: string, format: SharingFormat, sky: SharingSky, version?: number) {
  return `/api/sharing${post}/${format}?sky=${sky}${version === undefined ? "" : `&v=${version}-${sharingDesign}`}`;
}
