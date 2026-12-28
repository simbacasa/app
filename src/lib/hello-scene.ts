import { drawHouse, drawLetter } from "./scene-objects";

export const HELLO_SCENE_HEIGHT = 67;
/** The house and the waiting lion fit in this width. Anything wider gives the lion a longer walk. */
export const HELLO_SCENE_MIN_WIDTH = 140;
/** The lion has nodded hello and sits by the house with the letter while the visitor writes. */
export const HELLO_SCENE_WAITING = 3.2;
/** The letter lies on the doorstep and the lights are on. */
export const HELLO_SCENE_SENT = 5.4;

// The house drawing stands on y 74. The empty rows above its chimney are cut off.
const ground = 74, cut = 13;
const arrived = 1.6, handing = 3.5, delivered = 4.2;

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const ease = (value: number) => { const v = clamp(value); return v * v * (3 - 2 * v); };

/** The lion brings a letter to a member's house and leaves it at the door once the request is sent. Drawn at native pixel resolution. */
export function drawHelloScene(c: CanvasRenderingContext2D, lion: HTMLImageElement, width: number, time: number) {
  const t = Math.min(time, HELLO_SCENE_SENT);
  const left = Math.round((width - HELLO_SCENE_MIN_WIDTH) / 2);
  const rect = (x: number, y: number, w: number, h: number, colour: string) => {
    c.fillStyle = colour;
    c.fillRect(x, y, w, h);
  };

  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, width, HELLO_SCENE_HEIGHT);
  c.save();
  c.translate(0, -cut);

  // A quiet strip of ground, as on the support page.
  rect(6, ground, width - 12, 2, "#d3b99a");
  rect(14, ground + 2, width - 28, 1, "#e4cbaa");
  for (let x = 20; x < width - 24; x += 34) rect(x, ground + 4, 7, 1, "#d3b99a");

  drawHouse(c, left, { door: true, leftWindow: t >= delivered + 0.3, rightWindow: t >= delivered + 0.55 });

  // Trot in, nod hello and sit down. Up again to deliver the letter.
  const stop = left + 22, from = Math.min(8, stop - 16);
  const walking = t < arrived;
  const x = walking ? Math.round(from + (stop - from) * t / arrived) : stop;
  const standing = t < 2.8 || (t > HELLO_SCENE_WAITING + 0.1 && t < delivered + 0.4);
  const row = walking ? 1 : standing ? 0 : 5;
  const frame = walking ? Math.floor(t * 10) % 6 : row === 5 ? Math.floor(t * 4) % 6 : 0;
  rect(x + 9, ground, 26, 2, "#b99c82");
  c.save();
  // The sitting pose is two pixels shorter in the sprite sheet.
  c.translate(x + 40, ground - (row === 5 ? 22 : 24));
  c.scale(-1, 1);
  c.drawImage(lion, frame * 40, row * 26, 40, 26, 0, 0, 40, 26);
  c.restore();

  // The letter bobs along, dips twice as a hello, then goes from the lion's mouth to the doorstep in one small arc.
  const dip = walking ? Math.floor(t * 5) % 2 : (t >= 1.8 && t < 2.05) || (t >= 2.3 && t < 2.55) ? 2 : 0;
  const mouthX = x + 33, mouthY = ground - (row === 5 ? 13 : 15) + dip;
  const stepX = left + 95, stepY = ground - 11;
  const flight = ease((t - handing) / (delivered - handing));
  drawLetter(c, mouthX + (stepX - mouthX) * flight,
    mouthY + (stepY - mouthY) * flight - Math.sin(Math.PI * flight) * 6);
  c.restore();
}
