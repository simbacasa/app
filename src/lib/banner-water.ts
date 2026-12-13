import type { MastheadAtmosphere } from "./masthead-atmosphere";

export const WATER_WIDTH = 192;
export const WATER_HEIGHT = 32;

const waterPalette = {
  "pastel-sky": { base: [130, 176, 183], depth: [-13, -15, -12], light: [37, 31, 24] },
  "pastel-turquoise": { base: [103, 163, 159], depth: [-10, -14, -12], light: [49, 37, 32] },
  "pastel-gold": { base: [190, 149, 83], depth: [-16, -15, -12], light: [36, 39, 26] },
  "pastel-peach": { base: [163, 110, 93], depth: [-18, -14, -14], light: [41, 32, 24] },
  sunlit: { base: [66, 154, 153], depth: [-13, -17, -16], light: [54, 35, 28] },
  teal: { base: [0, 56, 55], depth: [20, 33, 30], light: [33, 48, 39] },
  gold: { base: [89, 61, 32], depth: [37, 28, 17], light: [56, 40, 22] },
  terracotta: { base: [83, 47, 42], depth: [36, 23, 15], light: [47, 31, 22] },
} as const;

export type BannerAtmosphere = keyof typeof waterPalette;

export function paintBannerWater(frame: ImageData, phase: number, atmosphere: BannerAtmosphere = "teal") {
  const t = phase * Math.PI * 2;
  const { base, depth: depthColour, light: reflection } = waterPalette[atmosphere];
  for (let row = 0; row < WATER_HEIGHT; row++) {
    const y = row / WATER_HEIGHT * Math.PI * 2;
    for (let col = 0; col < WATER_WIDTH; col++) {
      const x = col / WATER_WIDTH * Math.PI * 2;
      const ripple = Math.sin(4 * x + 2 * y + t + Math.sin(y - t))
        + Math.sin(7 * x - 3 * y - 2 * t + Math.cos(x + y + t))
        + Math.sin(3 * x + 4 * y + t);
      const light = Math.max(0, 1 - 4.5 * Math.abs(ripple - 0.6));
      const depth = 0.5 + 0.5 * Math.cos(2 * x - y + t);
      const pixel = (row * WATER_WIDTH + col) * 4;
      for (let channel = 0; channel < 3; channel++) {
        frame.data[pixel + channel] = base[channel] + depthColour[channel] * depth + reflection[channel] * light;
      }
      frame.data[pixel + 3] = 255;
    }
  }
}

export const MASTHEAD_SUN_X = 0.82;

const sunlight = [255, 207, 99] as const;
const reflectionSpan = 64;

const mastheadWater = {
  morning: { base: [128, 187, 176], shade: [13, 16, 15], reflection: [32, 24, 13] },
  daytime: { base: [139, 198, 212], shade: [34, 24, 22], reflection: [42, 23, 13] },
  evening: { base: [57, 126, 131], shade: [13, 20, 19], reflection: [35, 23, 12] },
  night: { base: [6, 63, 80], shade: [3, 10, 12], reflection: [25, 30, 34] },
} as const;

export function paintMastheadWater(frame: ImageData, phase: number, atmosphere: MastheadAtmosphere) {
  const { base, shade, reflection } = mastheadWater[atmosphere];
  const daytime = atmosphere === "daytime";
  const travel = daytime ? reflectionSpan : WATER_WIDTH;
  const sunlightOffset = Math.round(Math.sin(phase * 2 * Math.PI) * 3);
  const sunColumn = Math.round(MASTHEAD_SUN_X * WATER_WIDTH);
  for (let row = 0; row < WATER_HEIGHT; row++) {
    // Reflections sit on horizontal bands. Offset each band so they travel
    // together without forming a repeating vertical pattern.
    const spacing = row < 12 ? 4 : 3;
    const thickCrest = daytime && row % 12 === 1;
    const crest = row % spacing === 0 || thickCrest;
    const trough = daytime && row % 4 === 2;
    const depth = (1 - row / WATER_HEIGHT) * (daytime ? 0.65 : 1);
    const band = thickCrest ? row - 1 : row;
    const drift = Math.floor(phase * travel) + band * 37;
    const width = (daytime ? 13 : 8) + band % 5 + Math.floor(band / 4);

    const reflectedSun = daytime && (row === 22 || row === 25 || row === 27);
    const sunBand = 18 - (row - 22) * 2;
    const sunCentre = sunColumn + (row === 25 ? -sunlightOffset : sunlightOffset);

    for (let col = 0; col < WATER_WIDTH; col++) {
      const along = (col + drift) % reflectionSpan;
      const glint = crest && along < width ? (along < 3 || along >= width - 3 ? 0.35 : daytime ? 0.9 : 0.7) : 0;
      const shadow = trough && along >= 28 && along < 45 ? 0.55 : 0;
      const warmth = reflectedSun && Math.abs(col - sunCentre) < sunBand / 2 ? 0.24 : 0;
      const pixel = (row * WATER_WIDTH + col) * 4;
      for (let channel = 0; channel < 3; channel++) {
        const water = base[channel] - shade[channel] * (depth + shadow) + reflection[channel] * glint;
        frame.data[pixel + channel] = water + (sunlight[channel] - water) * warmth;
      }
      frame.data[pixel + 3] = 255;
    }
  }
}
