import { drawGround, drawHouse, drawLetter, drawLion } from "./scene-objects";
import { drawGoldenHeart } from "./support-scene";

export const ASKED_SCENE_HEIGHT = 67;
/** Both lions and the house fit in this width. */
export const ASKED_SCENE_MIN_WIDTH = 140;
/** The member has read the letter and sits opposite the one who asked. */
export const ASKED_SCENE_WAITING = 2.4;
/** The one who asked has the invitation. */
export const ASKED_SCENE_INVITED = 4.6;

// The house drawing stands on y 74. The empty rows above its chimney are cut off.
const ground = 74, cut = 13;
const out = 0.5, there = 1.7, handing = 2.8, handed = 3.4;

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const ease = (value: number) => { const v = clamp(value); return v * v * (3 - 2 * v); };

/** A member finds a letter on the doorstep and hands an invitation back once they say yes. Drawn at native pixel resolution. */
export function drawAskedScene(c: CanvasRenderingContext2D, lion: HTMLImageElement, width: number, time: number) {
  const t = Math.min(time, ASKED_SCENE_INVITED);
  const left = Math.round((width - ASKED_SCENE_MIN_WIDTH) / 2);

  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, width, ASKED_SCENE_HEIGHT);
  c.save();
  c.translate(0, -cut);
  drawGround(c, width, ground);
  drawHouse(c, left, { door: true, leftWindow: true, rightWindow: true });

  const up = t > ASKED_SCENE_WAITING + 0.1 && t < handed + 0.4;
  const asking = left + 2, stop = left + 52;
  drawLion(c, lion, asking, ground, up ? "stand" : "sit", true, t);

  // The letter waits on the doorstep until the member comes out and picks it up.
  const memberPose = t < there ? "walk" : t < there + 0.2 || up ? "stand" : "sit";
  const memberX = Math.round(left + 88 + (stop - left - 88) * clamp((t - out) / (there - out)));
  if (t < out) drawLetter(c, left + 95, ground - 11);
  else {
    drawLion(c, lion, memberX, ground, memberPose, false, t);
    // From mouth to mouth in one small arc. Each lion holds it at the height of its own pose.
    const letterY = ground - (memberPose === "sit" ? 13 : 15) + (memberPose === "walk" ? Math.floor(t * 5) % 2 : 0);
    const flight = ease((t - handing) / (handed - handing));
    const from = memberX - 8, to = asking + 33;
    drawLetter(c, from + (to - from) * flight, letterY - Math.sin(Math.PI * flight) * 4);
  }

  if (t >= handed + 0.1) drawGoldenHeart(c, left + 41, 44 - Math.round(ease((t - handed - 0.1) / 0.8) * 10));
  c.restore();
}
