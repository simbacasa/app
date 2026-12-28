import { drawGround, drawHouse, drawLion } from "./scene-objects";
import { drawGoldenHeart } from "./support-scene";

export const HOME_SCENE_HEIGHT = 67;
/** The house and the lions in front of it fit in this width. */
export const HOME_SCENE_MIN_WIDTH = 140;
export const WELCOME_SCENE_DURATION = 3;
export const THANKS_SCENE_DURATION = 4;

// The house drawing stands on y 74. The empty rows above its chimney are cut off.
const ground = 74, cut = 13;

function begin(c: CanvasRenderingContext2D, width: number) {
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, width, HOME_SCENE_HEIGHT);
  c.save();
  c.translate(0, -cut);
  drawGround(c, width, ground);
  return Math.round((width - HOME_SCENE_MIN_WIDTH) / 2);
}

/** A visitor trots up to the door and sits down. Someone is home: the windows light up. Drawn at native pixel resolution. */
export function drawWelcomeScene(c: CanvasRenderingContext2D, lion: HTMLImageElement, width: number, time: number) {
  const t = Math.min(time, WELCOME_SCENE_DURATION);
  const left = begin(c, width);
  drawHouse(c, left, { door: true, leftWindow: t >= 2.1, rightWindow: t >= 2.4 });
  const stop = left + 34, from = Math.min(8, stop - 26);
  drawLion(c, lion, Math.round(from + (stop - from) * Math.min(1, t / 1.7)), ground, t < 1.7 ? "walk" : t < 1.9 ? "stand" : "sit", true, t);
  c.restore();
}

/** Host and guest come home together, and the golden heart rises above them. Drawn at native pixel resolution. */
export function drawThanksScene(c: CanvasRenderingContext2D, lion: HTMLImageElement, width: number, time: number) {
  const t = Math.min(time, THANKS_SCENE_DURATION);
  const left = begin(c, width);
  drawHouse(c, left, { door: true, leftWindow: true, rightWindow: true });

  // The one from the house comes out to meet the one trotting in. They sit down face to face.
  const guest = left + 2, host = left + 50;
  const pose = t < 1.6 ? "walk" : t < 1.8 ? "stand" : "sit";
  const way = Math.min(1, t / 1.6);
  drawLion(c, lion, Math.round(-40 + (guest + 40) * way), ground, pose, true, t);
  drawLion(c, lion, Math.round(left + 78 + (host - left - 78) * way), ground, pose, false, t);

  if (t >= 2.1) {
    const rise = 1 - (1 - Math.min(1, (t - 2.1) / 0.9)) ** 3;
    drawGoldenHeart(c, left + 41, 48 - Math.round(rise * 14));
  }
  c.restore();
}
