export const CONTACT_SCENE_HEIGHT = 41;
/** The lion and the mailbox fit in this width. Anything wider gives the lion a longer walk. */
export const CONTACT_SCENE_MIN_WIDTH = 120;
/** The lion sits by the open mailbox with the letter while the member writes. */
export const CONTACT_SCENE_WAITING = 3;
/** The letter is posted and the flag is up. */
export const CONTACT_SCENE_SENT = 5.8;

const petrol = "#164b4b", gold = "#fbc44f", ground = 36;

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const ease = (value: number) => { const v = clamp(value); return v * v * (3 - 2 * v); };

/** The lion brings a letter and posts it once the message is sent. Drawn at native pixel resolution. */
export function drawContactScene(c: CanvasRenderingContext2D, lion: HTMLImageElement, width: number, time: number) {
  const t = Math.min(time, CONTACT_SCENE_SENT);
  const left = Math.round((width - CONTACT_SCENE_MIN_WIDTH) / 2);
  const box = left + 77;
  const rect = (x: number, y: number, w: number, h: number, colour: string) => {
    c.fillStyle = colour;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  };

  function letter(x: number, y: number) {
    rect(x, y, 14, 10, petrol);
    rect(x + 1, y + 1, 12, 8, "#fffaf0");
    for (let step = 0; step < 5; step++) {
      rect(x + 1 + step, y + 1 + step, 1, 1, "#b99c82");
      rect(x + 12 - step, y + 1 + step, 1, 1, "#b99c82");
    }
    rect(x + 6, y + 4, 2, 3, "#d59b45");
  }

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

  // Mailbox on its post.
  const open = t < 4.1;
  rect(box + 15, 25, 6, 11, petrol);
  rect(box + 17, 25, 2, 11, "#c28c57");
  rect(box + 11, ground - 1, 14, 2, "#b99c82");
  rect(box + 3, 6, 29, 1, petrol);
  rect(box + 1, 7, 33, 2, petrol);
  rect(box, 9, 35, 16, petrol);
  rect(box + 9, 7, 23, 2, "#a8cdc0");
  rect(box + 10, 9, 24, 11, "#7fb0a9");
  rect(box + 10, 20, 24, 4, "#5f938d");
  // The round front, dark while it stands open.
  rect(box + 3, 7, 5, 1, open ? "#0d3434" : "#a8cdc0");
  rect(box + 1, 9, 8, 15, open ? "#0d3434" : "#a8cdc0");
  rect(box + 2, 8, 6, 1, open ? "#0d3434" : "#a8cdc0");
  if (open) { rect(box - 5, 23, 7, 3, petrol); rect(box - 4, 24, 5, 1, "#a8cdc0"); }
  else rect(box + 4, 14, 2, 3, gold);

  // The flag goes up once the letter is in.
  const raised = ease((t - 4.2) / 0.3);
  if (raised < 0.5) { rect(box + 17, 13, 13, 3, petrol); rect(box + 24, 12, 7, 6, petrol); rect(box + 25, 13, 5, 4, gold); }
  else { rect(box + 25, 1, 2, 15, petrol); rect(box + 26, 0, 9, 7, petrol); rect(box + 27, 1, 7, 5, gold); }

  // From the lion's mouth into the mailbox. Whatever has passed the opening is out of sight.
  const flight = ease((t - 3.3) / 0.75);
  if (flight < 1) {
    const mouthX = x + 33, mouthY = ground - (row >= 4 ? 13 : 15) + (walking ? Math.floor(t * 5) % 2 : 0);
    c.save();
    c.beginPath();
    c.rect(0, 0, box + 7, CONTACT_SCENE_HEIGHT);
    c.clip();
    letter(mouthX + (box + 7 - mouthX) * flight, mouthY + (12 - mouthY) * flight - Math.sin(Math.PI * flight) * 6);
    c.restore();
  }

  if (t >= 4.4 && t < 5.2) {
    const spread = Math.round((t - 4.4) * 5);
    for (const [dx, dy] of [[-6, 4], [40, 3], [41, 17]]) {
      const sx = box + dx + Math.sign(dx) * spread;
      rect(sx - 1, dy, 3, 1, gold); rect(sx, dy - 1, 1, 3, gold);
    }
  }
}
