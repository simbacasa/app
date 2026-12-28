import { drawLetter } from "./scene-objects";

export const CONTACT_SCENE_HEIGHT = 41;
/** The lion and the mailbox fit in this width. Anything wider gives the lion a longer walk. */
export const CONTACT_SCENE_MIN_WIDTH = 124;
/** The lion sits by the letterbox with the letter while the member writes. */
export const CONTACT_SCENE_WAITING = 3;
/** The letter is posted and the flag is up. */
export const CONTACT_SCENE_SENT = 5.8;

const petrol = "#285451", gold = "#fbc44f", ground = 36;

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const ease = (value: number) => { const v = clamp(value); return v * v * (3 - 2 * v); };

/** The lion brings a letter and posts it once the message is sent. Drawn at native pixel resolution. */
export function drawContactScene(c: CanvasRenderingContext2D, lion: HTMLImageElement, width: number, time: number) {
  const t = Math.min(time, CONTACT_SCENE_SENT);
  const left = Math.round((width - CONTACT_SCENE_MIN_WIDTH) / 2);
  const box = left + 78, slot = 13;
  const rect = (x: number, y: number, w: number, h: number, colour: string) => {
    c.fillStyle = colour;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  };

  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, width, CONTACT_SCENE_HEIGHT);

  // A quiet strip of ground, as on the support page.
  rect(6, ground, width - 12, 2, "#d3b99a");
  rect(14, ground + 2, width - 28, 1, "#e4cbaa");
  for (let x = 20; x < width - 24; x += 34) rect(x, ground + 4, 7, 1, "#d3b99a");

  // Trot in and sit down with the letter. Stand up to post it, then sit again.
  const stop = left + 20, from = Math.min(8, stop - 16);
  const walking = t < 1.6;
  const x = walking ? Math.round(from + (stop - from) * t / 1.6) : stop;
  const standing = t < 1.8 || (t > CONTACT_SCENE_WAITING + 0.15 && t < 4.6);
  const crouching = !standing && (t < 2 || (t > CONTACT_SCENE_WAITING && t < 4.8));
  const row = walking ? 1 : standing ? 0 : crouching ? 4 : 5;
  const frame = walking ? Math.floor(t * 10) % 6 : row === 5 ? Math.floor(t * 4) % 6 : 0;
  rect(x + 9, ground, 26, 2, "#b99c82");
  c.save();
  // The crouching and sitting poses are two pixels shorter in the sprite sheet.
  c.translate(x + 40, ground - (row >= 4 ? 22 : 24));
  c.scale(-1, 1);
  c.drawImage(lion, frame * 40, row * 26, 40, 26, 0, 0, 40, 26);
  c.restore();

  // The letterbox from the joining pictures, here on a post and with a flag.
  rect(box + 15, 26, 6, ground - 26, petrol);
  rect(box + 17, 26, 2, ground - 26, "#c28c57");
  rect(box + 11, ground - 1, 14, 2, "#b99c82");
  rect(box + 2, 7, 32, 19, petrol);
  rect(box + 4, 8, 28, 16, "#7faaa0");
  rect(box + 5, 12, 3, 1, "#b2b69a");
  rect(box + 8, slot, 20, 3, "#436d65");
  rect(box + 15, 19, 6, 2, "#dbbc70");
  rect(box, 4, 36, 3, "#557e71");

  // The flag goes up once the letter is in.
  if (t < 4.35) { rect(box + 34, 14, 2, 8, petrol); rect(box + 34, 19, 7, 5, petrol); rect(box + 35, 20, 5, 3, gold); }
  else { rect(box + 34, 3, 2, 13, petrol); rect(box + 34, 1, 8, 6, petrol); rect(box + 35, 2, 6, 4, gold); }

  // From the lion's mouth to the slot in one small arc, then down into the letterbox.
  const flight = ease((t - 3.3) / 0.65);
  const drop = clamp((t - 3.95) / 0.3);
  if (drop < 1) {
    const mouthX = x + 33, mouthY = ground - (row >= 4 ? 13 : 15) + (walking ? Math.floor(t * 5) % 2 : 0);
    const slotX = box + 10, slotY = slot - 8;
    c.save();
    c.beginPath();
    if (drop > 0) c.rect(0, 0, width, slot + 2);
    else c.rect(0, 0, width, CONTACT_SCENE_HEIGHT);
    c.clip();
    drawLetter(c, mouthX + (slotX - mouthX) * flight,
      mouthY + (slotY - mouthY) * flight - Math.sin(Math.PI * flight) * 4 + drop * 10);
    c.restore();
  }

  if (t >= 4.4 && t < 5.2) {
    const spread = Math.round((t - 4.4) * 5);
    for (const [dx, dy] of [[-5, 5], [-4, 19], [46, 14]]) {
      const sx = box + dx + Math.sign(dx) * spread;
      rect(sx - 1, dy, 3, 1, gold); rect(sx, dy - 1, 1, 3, gold);
    }
  }
}
