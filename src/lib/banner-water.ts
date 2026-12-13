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
