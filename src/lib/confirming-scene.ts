import { drawGround, drawHouse, drawLion } from "./scene-objects";
import { drawGoldenHeart } from "./support-scene";

export const CONFIRMING_SCENE_HEIGHT = 67;
/** The house and the waiting lion fit in this width. Anything wider gives the lion a longer walk. */
export const CONFIRMING_SCENE_MIN_WIDTH = 140;
export const CONFIRMING_SCENE_DURATION = 3;

// The house drawing stands on y 74. The empty rows above its chimney are cut off.
const ground = 74, cut = 13;

/** The lion brings the golden heart to the door and sits down to wait. The first light goes on inside. Drawn at native pixel resolution. */
export function drawConfirmingScene(c: CanvasRenderingContext2D, lion: HTMLImageElement, width: number, time: number) {
  const t = Math.min(time, CONFIRMING_SCENE_DURATION);
  const left = Math.round((width - CONFIRMING_SCENE_MIN_WIDTH) / 2);
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, width, CONFIRMING_SCENE_HEIGHT);
  c.save();
  c.translate(0, -cut);
  drawGround(c, width, ground);
  drawHouse(c, left, { door: false, leftWindow: false, rightWindow: t >= 2.5 });

  const stop = left + 20, from = Math.min(8, stop - 16);
  const pose = t < 1.7 ? "walk" : t < 2 ? "stand" : "sit";
  const x = Math.round(from + (stop - from) * Math.min(1, t / 1.7));
  drawLion(c, lion, x, ground, pose, true, t);
  drawGoldenHeart(c, x + 34, ground - (pose === "sit" ? 13 : 15) + (pose === "walk" ? Math.floor(t * 5) % 2 : 0));
  c.restore();
}
