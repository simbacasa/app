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

const reflectionSpan = 64;

const mastheadWater = {
  morning: { base: [128, 187, 176], shade: [13, 16, 15], reflection: [32, 24, 13] },
  evening: { base: [57, 126, 131], shade: [13, 20, 19], reflection: [35, 23, 12] },
  night: { base: [6, 63, 80], shade: [3, 10, 12], reflection: [25, 30, 34] },
} as const;

export function paintMastheadWater(frame: ImageData, phase: number, atmosphere: MastheadAtmosphere, cloudStyle: keyof typeof cloudVisibility = "current", skyCloud?: string) {
  if (atmosphere === "daytime") return paintMastheadClouds(frame, phase, cloudStyle, skyCloud);

  const { base, shade, reflection } = mastheadWater[atmosphere];
  for (let row = 0; row < WATER_HEIGHT; row++) {
    const crest = row % (row < 12 ? 4 : 3) === 0;
    const depth = 1 - row / WATER_HEIGHT;
    const drift = Math.floor(phase * WATER_WIDTH) + row * 37;
    const width = 8 + row % 5 + Math.floor(row / 4);
    for (let col = 0; col < WATER_WIDTH; col++) {
      const along = (col + drift) % reflectionSpan;
      const glint = crest && along < width ? (along < 3 || along >= width - 3 ? 0.35 : 0.7) : 0;
      const pixel = (row * WATER_WIDTH + col) * 4;
      for (let channel = 0; channel < 3; channel++) {
        frame.data[pixel + channel] = base[channel] - shade[channel] * depth + reflection[channel] * glint;
      }
      frame.data[pixel + 3] = 255;
    }
  }
}

const cloudColours = {
  turquoise: [133, 190, 205],
  blue: [211, 235, 245],
  cream: [250, 243, 224],
} as const;

// Each row is an offset and width in canvas pixels. The shoulders and
// uneven bases give the silhouettes more height without filling the sky.
const clouds = [
  { x: 7, y: 3, drift: 7, shift: 0, opacity: 157, rows: [[7, 5], [5, 9], [3, 12], [0, 17], [2, 14], [6, 8]] },
  { x: 38, y: 12, drift: 4, shift: .16, opacity: 129, rows: [[3, 4], [2, 7], [0, 12], [1, 10], [4, 5]] },
  { x: 65, y: 4, drift: 9, shift: .28, opacity: 150, rows: [[9, 6], [7, 10], [4, 17], [2, 21], [0, 25], [2, 21], [6, 13]] },
  { x: 111, y: 10, drift: 6, shift: .46, opacity: 145, rows: [[5, 5], [3, 9], [1, 13], [0, 16], [2, 11], [5, 6]] },
  { x: 143, y: 2, drift: 5, shift: .63, opacity: 139, rows: [[11, 6], [9, 10], [5, 15], [2, 21], [0, 26], [3, 20], [7, 11]] },
  { x: 176, y: 15, drift: 8, shift: .78, opacity: 119, rows: [[4, 5], [2, 9], [0, 14], [2, 10], [4, 6]] },
] as const;

const finalClouds = [
  { ...clouds[0], rows: [[8, 6], [5, 13], [3, 17], [0, 23], [2, 20], [5, 15], [8, 8]] },
  { ...clouds[1], rows: [[4, 4], [2, 8], [0, 13], [3, 9]] },
  { ...clouds[2], rows: [[10, 7], [7, 15], [4, 21], [0, 28], [2, 25], [5, 19], [7, 12], [11, 6]] },
  clouds[3],
  { ...clouds[4], rows: [[9, 7], [6, 14], [3, 21], [0, 25], [3, 20], [7, 12]] },
  clouds[5],
] as const;

const compositionClouds = [
  finalClouds[0],
  { ...finalClouds[1], rows: [[5, 5], [2, 10], [0, 14], [1, 12], [4, 8]] },
  finalClouds[2],
  { ...finalClouds[3], rows: [[7, 5], [4, 11], [1, 16], [0, 19], [2, 16], [6, 8]] },
  finalClouds[4],
  { ...finalClouds[5], rows: [[5, 4], [3, 8], [0, 13], [2, 11], [5, 5]] },
] as const;

const cloudVisibility = { current: 1, refined: 1.23, final: 1.42, composition: 1.58 } as const;

function paintMastheadClouds(frame: ImageData, phase: number, style: keyof typeof cloudVisibility, skyCloud?: string) {
  frame.data.fill(0);
  const tint = skyCloud && [1, 3, 5].map(i => Number.parseInt(skyCloud.slice(i, i + 2), 16));
  const formations = style === "composition" ? compositionClouds : style === "final" ? finalClouds : clouds;
  for (const { x, y, drift, shift, opacity, rows } of formations) {
    const offset = Math.round(drift * Math.sin((phase + shift) * Math.PI * 2));
    rows.forEach(([inset, width], step) => {
      const colour = step === 0 ? cloudColours.cream : step === 1 ? cloudColours.blue : cloudColours.turquoise;
      const edge = step === 0 ? .62 : step === rows.length - 1 ? .75 : 1;
      const alpha = Math.min(255, Math.round(opacity * cloudVisibility[style] * edge));
      const rgba = [...(tint ? colour.map((channel, i) => Math.round(channel * .34 + tint[i] * .66)) : colour), alpha];
      for (let pixel = 0; pixel < width; pixel++) {
        const col = (x + inset + offset + pixel + WATER_WIDTH) % WATER_WIDTH;
        frame.data.set(rgba, ((y + step) * WATER_WIDTH + col) * 4);
      }
    });
  }
}
