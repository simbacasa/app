import type { CityArtwork } from "./city-registry";

export type PixelBox = (x: number, y: number, width: number, height: number, colour: string) => void;

type Inks = {
  outline: string;
  cream: string;
  distance: string;
  sage: string;
  sky: string;
  night: boolean;
};

const gold = "#deb36d";
const terracotta = "#b98470";
const teal = "#709c92";

/** Paint broad silhouettes with integer steps so they read at postcard scale. */
export function drawCitySkyline(box: PixelBox, city: CityArtwork, inks: Inks) {
  const { distance, outline, sky, cream } = inks;
  switch (city) {
    case "Berlin":
      box(117, 5, 1, 10, outline);
      box(114, 16, 7, 5, distance);
      box(115, 15, 5, 7, distance);
      box(117, 21, 2, 24, distance);
      break;
    case "Barcelona":
      for (const [x, y] of [[81, 13], [88, 8], [95, 10], [102, 15]]) {
        box(x + 2, y - 2, 1, 3, cream);
        box(x + 1, y + 1, 3, 5, distance);
        box(x, y + 6, 5, 26, distance);
        box(x + 2, y + 10, 1, 10, sky);
      }
      box(76, 35, 36, 11, distance);
      break;
    case "Paris":
    case "Tokyo": {
      const x = city === "Paris" ? 91 : 118;
      const colour = city === "Paris" ? outline : terracotta;
      box(x, 4, 1, 6, colour);
      for (let y = 10; y < 45; y++) {
        const halfWidth = 1 + Math.floor(((y - 10) / 8) ** 2);
        box(x - halfWidth, y, 2, 1, colour);
        box(x + halfWidth, y, 2, 1, colour);
        if (y % 5 === 0) box(x - halfWidth, y, halfWidth * 2 + 2, 1, colour);
      }
      box(x - 6, 25, 13, 3, colour);
      box(x - 10, 36, 21, 2, colour);
      break;
    }
    case "Istanbul":
      for (const [x, y] of [[68, 13], [103, 11]]) {
        box(x, y, 1, 2, cream);
        box(x, y + 2, 2, 25, distance);
        box(x - 1, y + 8, 4, 1, cream);
      }
      for (let row = 0; row < 8; row++) box(86 - row, 19 + row, 5 + row * 2, 1, distance);
      box(78, 27, 21, 15, distance);
      break;
    case "Naples":
      for (let row = 0; row < 25; row++) {
        box(93 - row * 2, 16 + row, 18 + row * 3, 1, distance);
      }
      box(95, 14, 14, 2, distance);
      break;
    case "Rio": {
      const domeSlices = [
        [118, 11, 5, 2], [115, 13, 11, 2], [112, 15, 17, 3], [110, 18, 22, 3],
        [109, 21, 25, 4], [108, 25, 28, 4], [107, 29, 33, 4], [105, 33, 38, 4],
        [102, 37, 45, 4], [98, 41, 54, 4],
      ];
      for (const [x, y, width, height] of domeSlices) box(x, y, width, height, distance);
      for (let row = 0; row < 20; row++) box(65 - row, 25 + row, 9 + row * 2, 1, inks.sage);
      break;
    }
  }
}

function awning(box: PixelBox, x: number, y: number, width: number, cream: string) {
  box(x, y, width, 3, cream);
  for (let stripe = x + 1; stripe < x + width; stripe += 4) box(stripe, y, 2, 3, terracotta);
}

function shop(box: PixelBox, x: number, width: number, inks: Inks, front: string) {
  box(x, 35, width, 11, inks.cream);
  box(x, 43, width, 3, front);
  box(x + 3, 38, width - 7, 4, inks.outline);
  box(x + width - 4, 38, 3, 8, front);
  awning(box, x - 1, 35, width + 2, inks.cream);
}

function bicycle(box: PixelBox, x: number, y: number, outline: string) {
  box(x, y, 3, 3, outline);
  box(x + 7, y, 3, 3, outline);
  box(x + 2, y, 6, 1, outline);
  box(x + 3, y - 2, 3, 1, outline);
  box(x + 7, y - 3, 2, 1, outline);
}

/** Small everyday details stay in the street, separate from the skyline. */
export function drawCulturalDetails(box: PixelBox, city: CityArtwork, inks: Inks) {
  const { outline, cream, night } = inks;
  switch (city) {
    case "Berlin":
      shop(box, 124, 19, inks, teal);
      box(129, 32, 9, 2, gold);
      bicycle(box, 148, 48, outline);
      break;
    case "Paris":
      shop(box, 116, 22, inks, teal);
      for (const x of [142, 153]) {
        box(x, 44, 7, 1, terracotta);
        box(x + 3, 39, 1, 10, outline);
        box(x - 1, 47, 2, 1, outline);
        box(x + 6, 47, 2, 1, outline);
      }
      break;
    case "Barcelona":
      shop(box, 125, 22, inks, teal);
      for (let x = 119; x <= 158; x += 2) box(x, 48 + x % 4, 2, 2, teal);
      break;
    case "Amsterdam":
      for (const x of [23, 28, 33, 143, 148]) {
        box(x, 44, 2, 2, terracotta);
        box(x + 1, 46, 1, 3, teal);
      }
      break;
    case "Lisbon":
      shop(box, 40, 20, inks, teal);
      for (let y = 25; y < 39; y += 3) {
        for (let x = 140 + y % 2; x < 155; x += 3) box(x, y, 1, 1, teal);
      }
      break;
    case "Tokyo":
      shop(box, 40, 23, inks, terracotta);
      for (const x of [42, 59]) box(x, 37, 3, 4, night ? gold : terracotta);
      break;
    case "Istanbul":
      box(132, 43, 13, 4, cream);
      awning(box, 131, 39, 15, cream);
      for (const x of [134, 139, 143]) box(x, 42, 2, 2, gold);
      break;
    case "Naples":
      shop(box, 139, 22, inks, terracotta);
      box(164, 45, 5, 2, cream);
      box(165, 47, 2, 3, outline);
      break;
    case "Rio":
      for (let x = 14; x < 175; x += 8) box(x, 50 + x % 3, 5, 1, outline);
      box(150, 47, 3, 3, cream);
      box(151, 48, 1, 1, outline);
      break;
    case "Copenhagen":
      bicycle(box, 47, 49, outline);
      break;
  }
}

/** One brief movement per destination, drawn over the cached street. */
export function drawCityMovement(box: PixelBox, city: CityArtwork, elapsed: number, staticPose: boolean, night: boolean) {
  const stop = staticPose || elapsed >= 3100;
  const phase = stop ? 1 : Math.max(0, Math.min(1, elapsed / 3100));
  switch (city) {
    case "Lisbon": {
      const x = 96 + Math.round(41 * phase);
      box(x, 41, 22, 10, "#485f58");
      box(x + 1, 42, 20, 7, gold);
      for (let window = x + 3; window < x + 19; window += 4) box(window, 44, 3, 3, "#557b7b");
      box(x + 3, 51, 2, 1, "#485f58");
      box(x + 17, 51, 2, 1, "#485f58");
      break;
    }
    case "Amsterdam":
      bicycle(box, 102 + Math.round(37 * phase), 48, "#365e59");
      break;
    case "Paris":
      if (!stop && phase > 0.26 && phase < 0.78) {
        const rise = Math.round((phase - .26) * 10);
        box(147, 38 - rise, 1, 2, "#faf0d8");
        box(146, 37 - rise, 1, 1, "#faf0d8");
      }
      break;
    case "Tokyo":
      if (night && !stop && phase > .25 && phase < .72) {
        box(43, 38, 1, 2, "#fff0bc");
        box(60, 38, 1, 2, "#fff0bc");
      }
      break;
  }
}
