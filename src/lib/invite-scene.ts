import { drawLetter } from "./scene-objects";
import { drawGoldenHeart } from "./support-scene";

export const INVITE_SCENE_HEIGHT = 42;
/** Both lions fit in this width. Anything wider gives them a longer walk. */
export const INVITE_SCENE_MIN_WIDTH = 124;
/** The lions sit face to face, and the invitation is still with the one who invites. */
export const INVITE_SCENE_WAITING = 2.6;
/** The friend has the invitation. */
export const INVITE_SCENE_SHARED = 5;

const ground = 37, friendFrom = 0.7, handing = 2.9, handed = 3.6;

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const ease = (value: number) => { const v = clamp(value); return v * v * (3 - 2 * v); };

/** A lion brings an invitation to a friend and hands it over once the link is shared. Drawn at native pixel resolution. */
export function drawInviteScene(c: CanvasRenderingContext2D, lion: HTMLImageElement, width: number, time: number) {
  const t = Math.min(time, INVITE_SCENE_SHARED);
  const left = Math.round((width - INVITE_SCENE_MIN_WIDTH) / 2);
  const rect = (x: number, y: number, w: number, h: number, colour: string) => {
    c.fillStyle = colour;
    c.fillRect(Math.round(x), Math.round(y), w, h);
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
  c.clearRect(0, 0, width, INVITE_SCENE_HEIGHT);

  // A quiet strip of ground, as on the support page.
  rect(6, ground, width - 12, 2, "#d3b99a");
  rect(14, ground + 2, width - 28, 1, "#e4cbaa");
  for (let x = 20; x < width - 24; x += 34) rect(x, ground + 4, 7, 1, "#d3b99a");

  // One trots in from each side. Both get up for the invitation and sit down again.
  const poseAt = (arrived: number) => t < arrived ? "walk"
    : t < arrived + 0.2 || (t > INVITE_SCENE_WAITING + 0.1 && t < handed + 0.4) ? "stand" : "sit";
  const hostStop = left + 6, friendStop = left + 78;
  const hostX = Math.round(-40 + (hostStop + 40) * clamp(t / 1.6));
  const friendX = Math.round(width + (friendStop - width) * clamp((t - friendFrom) / 1.5));
  const hostPose = poseAt(1.6), friendPose = poseAt(friendFrom + 1.5);
  drawLion(hostX, hostPose, true);
  drawLion(friendX, friendPose, false);

  // From mouth to mouth in one small arc. Each lion holds it at the height of its own pose.
  const holder = t < handing ? hostPose : friendPose;
  const letterY = ground - (holder === "sit" ? 13 : 15) + (holder === "walk" ? Math.floor(t * 5) % 2 : 0);
  const flight = ease((t - handing) / (handed - handing));
  const from = hostX + 33, to = friendX - 8;
  drawLetter(c, from + (to - from) * flight, letterY - Math.sin(Math.PI * flight) * 5);

  // The golden heart comes up between them.
  if (t >= handed + 0.1) {
    const rise = ease((t - handed - 0.1) / 0.8);
    drawGoldenHeart(c, left + 57, 9 - Math.round(rise * 8));
  }
}
