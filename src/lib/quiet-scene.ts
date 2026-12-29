import { drawGround, drawLetter, drawLion } from "./scene-objects";

export const QUIET_SCENE_HEIGHT = 41;
export const QUIET_SCENE_MIN_WIDTH = 124;
/** One more letter has landed on the pile and the lion is still awake. */
export const QUIET_SCENE_WAITING = 1.6;
/** Alerts are off, so the lion sleeps next to its letters. */
export const QUIET_SCENE_ASLEEP = 5;

const ground = 36, dark = "#71391f", petrol = "#285451";

/** The sitting lion from the sprite sheet, lying down: head on its paws and eyes closed. `x` is the left edge of its 40 pixels. */
function drawSleepingLion(c: CanvasRenderingContext2D, lion: HTMLImageElement, x: number) {
  const row = 5 * 26, top = ground - 21;
  const rect = (rx: number, ry: number, w: number, h: number, colour: string) => {
    c.fillStyle = colour;
    c.fillRect(rx, ry, w, h);
  };
  rect(x + 3, ground, 33, 2, "#b99c82");
  c.save();
  c.translate(x + 40, top);
  c.scale(-1, 1);
  c.drawImage(lion, 15, row + 8, 25, 13, 15, 8, 25, 13);
  // The front leg, stretched out under the chin.
  rect(4, 18, 13, 3, "#ffbb49");
  rect(4, 20, 13, 1, "#ce6c29");
  rect(3, 18, 2, 3, "#9a4522");
  c.drawImage(lion, 3, row + 4, 16, 13, 3, 6, 16, 13);
  rect(7, 12, 1, 1, "#ffbb49");
  rect(6, 13, 3, 1, dark);
  c.restore();
}

function drawZ(c: CanvasRenderingContext2D, x: number, y: number, size: number) {
  c.fillStyle = petrol;
  c.fillRect(x, y, size, 1);
  c.fillRect(x, y + size - 1, size, 1);
  for (let i = 1; i < size - 1; i++) c.fillRect(x + size - 1 - i, y + i, 1, 1);
}

/** Letters pile up beside the lion. Once alerts are off, it can finally take a nap. */
export function drawQuietScene(c: CanvasRenderingContext2D, lion: HTMLImageElement, width: number, time: number) {
  const left = Math.round((width - QUIET_SCENE_MIN_WIDTH) / 2);
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, width, QUIET_SCENE_HEIGHT);
  drawGround(c, width, ground);

  const pile = left + 68, x = left + 20;
  c.fillStyle = "#b99c82";
  c.fillRect(pile - 1, ground, 34, 2);
  drawLetter(c, pile, ground - 10);
  drawLetter(c, pile + 17, ground - 10);
  const fall = Math.min(1, Math.max(0, (time - 0.5) / 0.6));
  if (fall > 0) drawLetter(c, pile + 8, Math.round(-10 + (ground - 10) * fall * fall));

  if (time <= QUIET_SCENE_WAITING + 0.4) drawLion(c, lion, x, ground, "sit", true, time);
  else drawSleepingLion(c, lion, x);
  for (const [start, dx, y, size] of [[2.8, 36, 10, 3], [3.4, 41, 5, 4], [4, 47, 0, 5]]) if (time >= start) drawZ(c, x + dx, y, size);
}
