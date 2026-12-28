import { drawHouse, drawLetter } from "./scene-objects";

export const GOODBYE_SCENE_HEIGHT = 84;
export const GOODBYE_SCENE_DURATION = 3.6;
/** The house and the sitting lion fit in this width. */
export const GOODBYE_SCENE_MIN_WIDTH = 140;

const ground = 74;

/** The lion brings the confirmation out of the lit house and nods goodbye. Drawn at native pixel resolution. */
export function drawGoodbyeScene(c: CanvasRenderingContext2D, lion: HTMLImageElement, width: number, time: number) {
  const t = Math.min(time, GOODBYE_SCENE_DURATION);
  const left = Math.round((width - GOODBYE_SCENE_MIN_WIDTH) / 2);
  const rect = (x: number, y: number, w: number, h: number, colour: string) => {
    c.fillStyle = colour;
    c.fillRect(x, y, w, h);
  };

  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, width, GOODBYE_SCENE_HEIGHT);

  // A quiet strip of ground, as on the support page.
  rect(6, ground, width - 12, 2, "#d3b99a");
  rect(14, ground + 2, width - 28, 1, "#e4cbaa");
  for (let x = 20; x < width - 24; x += 34) rect(x, ground + 5, 7, 1, "#d3b99a");

  drawHouse(c, left, { door: true, leftWindow: true, rightWindow: true });

  // Out of the door, then sit down. The lion in the sprite sheet already looks left, away from the house.
  const walking = t < 1.6;
  const x = left + (walking ? Math.round(78 - 54 * t / 1.6) : 24);
  const row = walking ? 1 : t < 1.8 ? 4 : 5;
  const frame = walking ? Math.floor(t * 10) % 6 : row === 5 ? Math.floor((t - 1.8) * 4) % 6 : 0;
  rect(x + 5, ground, 26, 2, "#b99c82");
  // The crouching and sitting poses are two pixels shorter in the sprite sheet.
  c.drawImage(lion, frame * 40, row * 26, 40, 26, x, ground - (row >= 4 ? 22 : 24), 40, 26);

  // The letter bobs along on the way and dips twice as a goodbye.
  const dip = walking ? Math.floor(t * 5) % 2 : (t >= 2.1 && t < 2.4) || (t >= 2.7 && t < 3) ? 2 : 0;
  drawLetter(c, x - 7, ground - (row >= 4 ? 13 : 15) + dip);
}
