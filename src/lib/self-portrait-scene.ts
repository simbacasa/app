import { drawGround, drawLion } from "./scene-objects";

export const SELF_PORTRAIT_SCENE_HEIGHT = 62;
/** The lion, its easel and the paint pots fit in this width. */
export const SELF_PORTRAIT_SCENE_MIN_WIDTH = 130;
/** The portrait is finished. */
export const SELF_PORTRAIT_SCENE_DURATION = 4;

const ground = 56, petrol = "#164b4b", cream = "#f8efdb", wood = "#a28160", woodDark = "#7d664c";

function box(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, colour: string) {
  c.fillStyle = colour;
  c.fillRect(x, y, w, h);
}

// The lion from the profile stickers, left half. The right half is the same, mirrored.
const face = [
  "........oo",
  "......ooyy",
  ".ooo.oyyyy",
  "oyyyooyyyy",
  "oybbyyyyyy",
  "oybbyyyyyy",
  "oybbyyeyyy",
  ".oyyyyeyyy",
  "..oooyyccn",
  "....oycocc",
  "....oyccoo",
  "....ooyccc",
  ".....ooyyy",
  "....oyyyyy",
  "...oyyyycc",
  "...oyyyccc",
  "...oyyyccc",
];
const paint: Record<string, string> = { o: petrol, y: "#ffb02e", b: "#a85c1f", c: "#ffe6a0", e: petrol, n: "#a85c1f" };

function drawPortrait(c: CanvasRenderingContext2D, x: number, y: number, rows: number) {
  face.slice(0, rows).forEach((row, dy) => [...row].forEach((pixel, dx) => {
    if (pixel === ".") return;
    box(c, x + dx, y + dy, 1, 1, paint[pixel]);
    box(c, x + 19 - dx, y + dy, 1, 1, paint[pixel]);
  }));
}

/** The lion paints itself, brush in its mouth. Drawn at native pixel resolution. */
export function drawSelfPortraitScene(c: CanvasRenderingContext2D, lion: HTMLImageElement, width: number, time: number) {
  const t = Math.min(time, SELF_PORTRAIT_SCENE_DURATION);
  const left = Math.round((width - SELF_PORTRAIT_SCENE_MIN_WIDTH) / 2), e = left + 72;
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, width, SELF_PORTRAIT_SCENE_HEIGHT);
  drawGround(c, width, ground);

  // Easel.
  box(c, e + 15, 3, 3, 8, woodDark);
  for (let y = 38; y < ground; y++) {
    const spread = Math.floor((y - 38) / 4);
    box(c, e + 5 - spread, y, 3, 1, wood); box(c, e + 25 + spread, y, 3, 1, wood);
  }
  box(c, e + 15, 38, 3, 14, woodDark);
  box(c, e, 8, 33, 28, petrol); box(c, e + 1, 9, 31, 26, cream); box(c, e + 1, 9, 31, 1, "#fffaf0");
  const rows = Math.round(Math.max(0, Math.min(1, (t - 0.6) / 2.6)) * face.length);
  if (rows > 2) { c.save(); c.beginPath(); c.rect(e + 1, 9, 31, rows * 1.6); c.clip(); box(c, e + 3, 11, 27, 22, "#bcd3c8"); c.restore(); }
  drawPortrait(c, e + 6, 16, rows);
  box(c, e - 2, 36, 37, 3, wood); box(c, e - 2, 36, 37, 1, "#c0a27d");
  // Paint pots.
  for (const [x, colour] of [[112, "#c0735f"], [121, "#6f9c93"]] as const) {
    box(c, left + x - 1, ground, 9, 2, "#b99c82");
    box(c, left + x, 48, 7, 8, petrol); box(c, left + x + 1, 50, 5, 5, "#f4e3ba"); box(c, left + x + 1, 49, 5, 2, colour);
  }

  // The brush dabs while the lion paints.
  const x = left + 26, painting = t > 0.6 && t < 3.2;
  drawLion(c, lion, x, ground, "sit", true, t);
  const dab = painting ? Math.floor(t * 6) % 2 : 0;
  box(c, x + 34, 43 - dab, 7, 1, woodDark); box(c, x + 41, 42 - dab, 2, 2, "#d9b477"); box(c, x + 43, 42 - dab, 3, 2, "#c0735f");
}
