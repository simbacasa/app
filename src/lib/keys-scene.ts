import { drawHouse, drawKey } from "./scene-objects";

export const KEYS_SCENE_HEIGHT = 67;
/** Both lions and the house fit in this width. */
export const KEYS_SCENE_MIN_WIDTH = 140;
/** The host sits by the house with the key until someone is picked. */
export const KEYS_SCENE_WAITING = 2.4;
/** The guest has the key and the house is lit. */
export const KEYS_SCENE_HANDED_OVER = 5.6;

// The house drawing stands on y 74. The empty rows above its chimney are cut off.
const ground = 74, cut = 13;
const guestFrom = 2.4, guestThere = 3.7, handing = 3.9, handed = 4.5;

/** One lion waits with the key, the other comes to fetch it once the member says who it is. Drawn at native pixel resolution. */
export function drawKeysScene(c: CanvasRenderingContext2D, lion: HTMLImageElement, width: number, time: number) {
  const t = Math.min(time, KEYS_SCENE_HANDED_OVER);
  const left = Math.round((width - KEYS_SCENE_MIN_WIDTH) / 2);
  const rect = (x: number, y: number, w: number, h: number, colour: string) => {
    c.fillStyle = colour;
    c.fillRect(x, y, w, h);
  };

  function drawLion(x: number, pose: "walk" | "stand" | "sit", facingRight: boolean) {
    const row = pose === "walk" ? 1 : pose === "sit" ? 5 : 0;
    const frame = pose === "walk" ? Math.floor(t * 10) % 6 : pose === "sit" ? Math.floor(t * 4) % 6 : 0;
    rect(x + (facingRight ? 9 : 5), ground, 26, 2, "#b99c82");
    c.save();
    // The sitting pose is two pixels shorter in the sprite sheet.
    c.translate(facingRight ? x + 40 : x, ground - (pose === "sit" ? 22 : 24));
    if (facingRight) c.scale(-1, 1);
    c.drawImage(lion, frame * 40, row * 26, 40, 26, 0, 0, 40, 26);
    c.restore();
  }

  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, width, KEYS_SCENE_HEIGHT);
  c.save();
  c.translate(0, -cut);

  // A quiet strip of ground, as on the support page.
  rect(6, ground, width - 12, 2, "#d3b99a");
  rect(14, ground + 2, width - 28, 1, "#e4cbaa");
  for (let x = 20; x < width - 24; x += 34) rect(x, ground + 4, 7, 1, "#d3b99a");

  drawHouse(c, left, { door: true, leftWindow: t >= handed + 0.2, rightWindow: t >= handed + 0.45 });

  // Out of the door with the key, then sit and wait. Up again to hand it over.
  const hostX = left + (t < 1.2 ? Math.round(78 - 26 * t / 1.2) : 52);
  const hostPose = t < 1.2 ? "walk" : t < 1.4 || (t > guestThere - 0.2 && t < handed + 0.3) ? "stand" : "sit";
  drawLion(hostX, hostPose, false);

  const guestStop = left + 4;
  const guestX = t < guestThere ? Math.round(-40 + (guestStop + 40) * (t - guestFrom) / (guestThere - guestFrom)) : guestStop;
  const guestPose = t < guestThere ? "walk" : t < handed + 0.3 ? "stand" : "sit";
  if (t > guestFrom) drawLion(guestX, guestPose, true);

  // From mouth to mouth. Each lion holds it at the height of its own pose.
  const keyY = ground - ((t < handing ? hostPose : guestPose) === "sit" ? 13 : 15) + (hostPose === "walk" ? Math.floor(t * 5) % 2 : 0);
  const moved = Math.max(0, Math.min(1, (t - handing) / (handed - handing)));
  drawKey(c, Math.round(hostX - 10 + (guestStop + 35 - (hostX - 10)) * moved), keyY);
  c.restore();
}
