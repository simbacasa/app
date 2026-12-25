export const stickerFramePalette = {
  cream: { label: "Warm cream", colour: "#F8F3E7" },
  gold: { label: "Golden yellow", colour: "#E5C879" },
  "sage-green": { label: "Sage green", colour: "#A9BEA0" },
  teal: { label: "Pastel teal", colour: "#A6C8BE" },
  sky: { label: "Sky blue", colour: "#A5C8D1" },
  "soft-lavender": { label: "Lavender", colour: "#B7AEC9" },
  rose: { label: "Dusty rose", colour: "#C99F9F" },
  indigo: { label: "Soft indigo", colour: "#909EBB" },
} as const;

// Keep the original keys and shades for saved profiles and existing illustrations.
export const legacyStickerColours = {
  ivory: { label: "Ivory", colour: "#FAF6EF" },
  sage: { label: "Sage", colour: "#A9CBBF" },
  blue: { label: "Dusty blue", colour: "#A4C9CF" },
  lavender: { label: "Lavender", colour: "#B9B3D2" },
  peach: { label: "Peach", colour: "#EAC9A5" },
  buttermilk: { label: "Buttermilk", colour: "#E8CF84" },
} as const;

export const stickerColours = { ...legacyStickerColours, ...stickerFramePalette };

export type StickerPreferences = {
  colour: keyof typeof stickerColours;
  /** Saved legacy treatments are retained until the member changes colour. */
  pattern?: string;
};

export const defaultSticker = { colour: "ivory", pattern: "plain" } as const;

export function stickerPreferences(value?: { colour: string; pattern?: string } | null): StickerPreferences {
  if (!value || !Object.hasOwn(stickerColours, value.colour)) return defaultSticker;
  return { colour: value.colour as StickerPreferences["colour"], pattern: "plain" };
}
