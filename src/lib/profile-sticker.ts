export const stickerColours = {
  ivory: { label: "Ivory", colour: "#FAF6EF" },
  sage: { label: "Sage", colour: "#A9CBBF" },
  blue: { label: "Dusty blue", colour: "#A4C9CF" },
  lavender: { label: "Lavender", colour: "#B9B3D2" },
  peach: { label: "Peach", colour: "#EAC9A5" },
  buttermilk: { label: "Buttermilk", colour: "#E8CF84" },
} as const;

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
