export const SUPPORT_SCENE_HEIGHT = 84;
export const SUPPORT_SCENE_DURATION = 4.8;
/** The house and the waiting lion fit in this width. Anything wider gives the lion a longer walk. */
export const SUPPORT_SCENE_MIN_WIDTH = 140;

const petrol = "#164b4b", gold = "#f3c269", roof = "#d59b45", wall = "#f4e3ba";

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const ease = (value: number) => { const v = clamp(value); return v * v * (3 - 2 * v); };

/** The golden heart, 11 by 10 pixels. */
export function drawGoldenHeart(c: CanvasRenderingContext2D, x: number, y: number) {
  const rect = (left: number, top: number, w: number, h: number, colour: string) => {
    c.fillStyle = colour;
    c.fillRect(Math.round(left), Math.round(top), w, h);
  };
  const rows = [[1, 3], [0, 11], [0, 11], [0, 11], [0, 11], [1, 9], [2, 7], [3, 5], [4, 3], [5, 1]];
  rows.forEach(([offset, length], row) => {
    rect(x + offset, y + row, length, 1, petrol);
    if (row === 0) rect(x + 7, y, 3, 1, petrol);
  });
  rect(x + 1, y + 1, 3, 1, "#fbc44f"); rect(x + 7, y + 1, 3, 1, "#fbc44f");
  rect(x + 1, y + 2, 9, 3, "#fbc44f");
  rect(x + 2, y + 5, 7, 1, "#fbc44f"); rect(x + 3, y + 6, 5, 1, "#fbc44f");
  rect(x + 4, y + 7, 3, 1, "#fbc44f"); rect(x + 5, y + 8, 1, 1, "#fbc44f");
  rect(x + 2, y + 2, 2, 1, "#fff0af"); rect(x + 2, y + 3, 1, 1, "#fff0af");
}

/** The lion brings the golden heart home and the windows light up. Drawn at native pixel resolution. */
export function drawSupportScene(c: CanvasRenderingContext2D, lion: HTMLImageElement, width: number, time: number) {
  const t = Math.min(time, SUPPORT_SCENE_DURATION);
  const left = Math.round((width - SUPPORT_SCENE_MIN_WIDTH) / 2);
  const rect = (x: number, y: number, w: number, h: number, colour: string) => {
    c.fillStyle = colour;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const house = (x: number, y: number, w: number, h: number, colour: string) => rect(left + x, y, w, h, colour);

  function heart(x: number, y: number, small = false) {
    if (small) {
      rect(x, y, 2, 2, gold); rect(x + 3, y, 2, 2, gold);
      rect(x, y + 1, 5, 2, gold); rect(x + 1, y + 3, 3, 1, gold); rect(x + 2, y + 4, 1, 1, gold);
      return;
    }
    drawGoldenHeart(c, x, y);
  }

  function windowPane(x: number, y: number, w: number, h: number, lit: boolean) {
    house(x - 1, y - 1, w + 2, h + 2, petrol);
    house(x, y, w, h, lit ? gold : "#587a72");
    house(x, y, w, 2, lit ? "#f7e5b3" : "#72968d");
    house(x + Math.floor(w / 2), y, 1, h, petrol);
    house(x, y + Math.floor(h / 2), w, 1, petrol);
    house(x - 2, y + h + 1, w + 4, 1, "#b99c82");
  }

  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, width, SUPPORT_SCENE_HEIGHT);

  const home = t >= 2.6;
  // A quiet strip of ground. No sky or frame, so the picture sits straight on the page.
  rect(6, 74, width - 12, 2, "#d3b99a");
  rect(14, 76, width - 28, 1, "#e4cbaa");
  for (let x = 20; x < width - 24; x += 34) rect(x, 79, 7, 1, "#d3b99a");

  // Chimney, with small hearts for smoke once the house is warm.
  house(117, 16, 8, 18, petrol);
  house(119, 18, 4, 16, "#c28c57");
  house(116, 14, 10, 3, petrol);
  for (const [start, offset, height] of [[3.3, 116, 9], [4, 122, 3]]) {
    if (t < start) continue;
    const rise = ease((t - start) / (SUPPORT_SCENE_DURATION - start));
    heart(left + offset, 9 - Math.round(rise * height), true);
  }

  // Stepped gable roof over cream walls, as in the house on the site menu.
  house(78, 40, 50, 34, petrol);
  house(80, 40, 46, 32, wall);
  house(80, 68, 46, 4, "#c3ad92");
  for (let row = 0; row < 15; row++) {
    const half = 2 + row * 2;
    house(103 - half, 14 + row * 2, half * 2, 2, petrol);
    if (row > 0) house(105 - half, 14 + row * 2, half * 2 - 4, 2, row % 4 === 3 ? "#c28c57" : roof);
  }
  house(73, 44, 60, 1, petrol);
  house(80, 45, 46, 1, "#d7b979");

  windowPane(84, 51, 9, 11, t >= 2.75);
  windowPane(113, 51, 9, 11, t >= 3);
  // Front door with a round golden handle and a step.
  house(97, 49, 12, 25, petrol);
  house(99, 51, 8, 21, "#c28c57");
  house(100, 53, 6, 6, home ? gold : "#587a72");
  house(105, 63, 1, 2, "#f3d37c");
  house(95, 72, 16, 2, "#b99c82");
  // Plant by the wall.
  house(128, 68, 8, 6, "#9b6648");
  house(127, 66, 10, 2, "#cf9664");
  house(131, 58, 2, 8, "#496e56");
  house(127, 59, 4, 4, "#6e9668");
  house(133, 56, 4, 5, "#85a677");
  // Light falling out of the door.
  if (t >= 2.75) { house(93, 74, 20, 2, "#f7e5b3"); house(89, 76, 28, 2, "#f7e5b3"); house(87, 78, 34, 1, "#f1d9a0"); }

  // Walk in, let go of the heart, then sit down by the lit house.
  const stop = left + 24, from = Math.min(8, stop - 16);
  const walking = t < 1.7;
  const x = walking ? Math.round(from + (stop - from) * t / 1.7) : stop;
  const row = walking ? 1 : t < 3.2 ? 0 : t < 3.4 ? 4 : 5;
  const frame = walking ? Math.floor(t * 10) % 6 : row === 5 ? Math.floor((t - 3.4) * 4) % 6 : 0;
  rect(x + 9, 74, 26, 2, "#b99c82");
  c.save();
  // The crouching and sitting poses are two pixels shorter in the sprite sheet.
  c.translate(x + 40, row >= 4 ? 52 : 50);
  c.scale(-1, 1);
  c.drawImage(lion, frame * 40, row * 26, 40, 26, 0, 0, 40, 26);
  c.restore();

  // The heart goes from the lion's mouth to the gable in one small arc.
  const flight = ease((t - 1.8) / 0.8);
  const bob = walking ? Math.floor(t * 5) % 2 : 0;
  const mouthX = x + 34, mouthY = 59 + bob;
  heart(mouthX + (left + 98 - mouthX) * flight, mouthY + (27 - mouthY) * flight - Math.sin(Math.PI * flight) * 14);

  if (t >= 2.6 && t < 3.3) {
    const spread = Math.round((t - 2.6) * 6);
    for (const [dx, dy] of [[-10, -4], [19, -5], [-8, 11], [18, 11]]) {
      const sx = left + 98 + dx + Math.sign(dx) * spread, sy = 27 + dy;
      rect(sx - 1, sy, 3, 1, "#fbc44f"); rect(sx, sy - 1, 1, 3, "#fbc44f");
    }
  }
}
