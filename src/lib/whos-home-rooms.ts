import { drawKey } from "./scene-objects";

/**
 * The little scenes behind the doors below the globe. A room is 270 by 90 drawn pixels.
 * A phone shows the middle 150 to 190 of them, so everything that matters stands between 56 and 214.
 */
export const ROOM_WIDTH = 270, ROOM_HEIGHT = 90;
const FLOOR = 82, P = "#164b4b", CREAM = "#faf5e8", GOLD = "#f3c269";

export const WHOS_HOME_SOURCES = {
  lion: "/brand/publishing/lion-sprites.png",
  lioness: "/brand/story/lioness-sprites.png",
  street: "/brand/story/street.png",
  sofa: "/brand/whos-home/sofa.png",
  desk: "/brand/whos-home/desk.png",
  plant: "/brand/whos-home/plant.png",
};
export type WhosHomeArt = Record<keyof typeof WHOS_HOME_SOURCES, HTMLImageElement>;
export type Room = {
  title: string;
  /** `t` counts the seconds in the room, `p` the seconds since it was last tapped (large when it wasn't). */
  draw: (c: Pixels, art: WhosHomeArt, t: number, p: number) => void;
};
type Pixels = CanvasRenderingContext2D;
type Pose = "walk" | "stand" | "sit" | "sleep";

/** r(x, y, width, height, colour) on one canvas. */
export const brush = (c: Pixels) => (x: number, y: number, w: number, h: number, colour: string) => {
  c.fillStyle = colour;
  c.fillRect(Math.round(x), Math.round(y), w, h);
};

/** Our original lion, never redrawn. `x` is the left edge of its 40 pixels, `ground` where its paws stand, `lift` how high it jumps. */
export function drawResident(c: Pixels, art: WhosHomeArt, x: number, ground: number, pose: Pose, right: boolean, t: number, lift = 0, she = false) {
  const sheet = she ? art.lioness : art.lion;
  const row = pose === "walk" ? 1 : pose === "stand" ? 0 : 5, frame = pose === "walk" ? Math.floor(t * 10) % 6 : 0;
  x = Math.round(x); ground = Math.round(ground);
  c.fillStyle = "rgba(90,60,35,.32)";
  c.fillRect(x + (right ? 9 : 5), ground, 26, 2);
  c.save();
  // The sitting pose is two pixels shorter in the sprite sheet.
  c.translate(right ? x + 40 : x, ground - lift - (row === 5 ? 22 : 24));
  if (right) c.scale(-1, 1);
  if (pose === "sleep") {
    // The sitting lion in pieces: the body lies flat, the tail on the ground, the head on the front paws. It breathes slowly.
    const r = brush(c), breath = Math.sin(t * 1.6) > .2 ? 1 : 0;
    // Every seven seconds the tail flicks twice, a pose from the sprite sheet.
    const dream = (t + 4) % 7, flick = dream > 5 && dream < 5.9 && Math.floor(dream * 5) % 2 === 0;
    const part = (sx: number, sy: number, w: number, h: number, down: number) => c.drawImage(art.lion, (flick ? 80 : 0) + sx, (flick ? 156 : 130) + sy, w, h, sx, sy + down, w, h);
    part(26, 9, 14, 9, 4);
    part(15, 16, 11, 5, 1); part(15, 12, 11, 5, 1 - breath);
    r(4, 20, 11, 2, "#ffbb49"); r(4, 21, 11, 1, "#cd6d2a"); r(3, 20, 2, 2, "#b75423");
    part(3, 4, 16, 12, 5);
    // The eye is closed.
    r(7, 15, 1, 1, "#ffbb49"); r(6, 16, 3, 1, "#71391f");
  } else c.drawImage(sheet, frame * 40, row * 26, 40, 26, 0, 0, 40, 26);
  c.restore();
}

/** Pixel pictures from text, one letter per colour. */
function sprite(c: Pixels, x: number, y: number, rows: string[], colours: Record<string, string>) {
  const r = brush(c);
  rows.forEach((row, j) => [...row].forEach((k, i) => colours[k] && r(x + i, y + j, 1, 1, colours[k])));
}
const catColours: Record<string, string> = { d: "#3f4a52", g: "#5e6c74", l: "#8796a0", p: "#d99a94", e: "#f3c269", k: "#22292e" };
const CAT = [
  "....d...d...............",
  "...dgd.dgd..............",
  "...dgggggd...dddddd.....",
  "..dggggggggddggggggdd...",
  "..dgkkgkkggggglgglgggd..",
  "..dgggpgggggglgglggggdd.",
  "...dgggggggggggggggggggd",
  "..ddddgggllgggggggggdggd",
  ".dllllddddddggggggddgggd",
  "..ddddddddddddddddddddd.",
];
function cat(c: Pixels, x: number, y: number, awake: boolean) {
  sprite(c, x, y, CAT, catColours);
  if (awake) { const r = brush(c); r(x + 4, y + 4, 2, 1, GOLD); r(x + 7, y + 4, 2, 1, GOLD); }
}
function heart(c: Pixels, x: number, y: number) { const r = brush(c); for (const [a, b, l] of [[1,0,2],[4,0,2],[0,1,7],[0,2,7],[1,3,5],[2,4,3],[3,5,1]] as const) r(x + a, y + b, l, 1, "#c9705f"); }
function note(c: Pixels, x: number, y: number, two: boolean, f = "#285451") { const r = brush(c); r(x, y + 5, 3, 2, f); r(x + 2, y, 1, 6, f); if (two) { r(x + 5, y + 4, 3, 2, f); r(x + 7, y - 1, 1, 6, f); r(x + 2, y - 1, 6, 2, f); } else r(x + 3, y + 1, 2, 1, f); }
const drawPlant = (c: Pixels, art: WhosHomeArt, x: number, y: number) => c.drawImage(art.plant, x, y);
/** A dream: small dots rise from the head at `x`, `y` and become a cloud. `t` counts the seconds since it began. The words lie on top. */
export function drawDream(c: Pixels, x: number, y: number, t: number) {
  const r = brush(c), puff = (X: number, Y: number, w: number, h: number) => { r(X + 1, Y, w - 2, h, P); r(X, Y + 1, w, h - 2, P); r(X + 1, Y + 1, w - 2, h - 2, CREAM); };
  if (t > 0) puff(x - 3, y - 4, 4, 4);
  if (t > .35) puff(x - 8, y - 10, 6, 5);
  if (t < .7) return;
  // The cloud: one shape, first in petrol and then a pixel smaller in cream.
  const X = x - DREAM.right - DREAM.width, Y = y - DREAM.up;
  for (const [grow, colour] of [[1, P], [0, CREAM]] as const) for (const [dx, dy, w, h] of [[2, 4, 54, 10], [0, 6, 58, 6], [6, 2, 13, 14], [8, 1, 9, 16], [22, 0, 15, 16], [24, -1, 11, 18], [40, 2, 12, 14], [42, 1, 8, 16]]) r(X + dx - grow, Y + dy - grow, w + grow * 2, h + grow * 2, colour);
}
/** Where the cloud lies, seen from the head. */
export const DREAM = { width: 58, right: 6, up: 29 };
export function drawZeds(c: Pixels, x: number, y: number, t: number) {
  const r = brush(c);
  for (let i = 0; i < 3; i++) {
    const p = (t * .35 + i / 3) % 1, s = 4 + Math.round(p * 2), X = x + p * 9 + (Math.floor(p * 6) % 2), Y = y - p * 17;
    c.globalAlpha = p > .8 ? .4 : 1;
    r(X, Y, s, 1, P); r(X, Y + s - 1, s, 1, P); for (let k = 1; k < s - 1; k++) r(X + s - 1 - k, Y + k, 1, 1, P);
  }
  c.globalAlpha = 1;
}
/** A headband laid over the standing lion's mane. The lion itself stays as it is. */
function headband(c: Pixels, x: number, ground: number, right: boolean, colour: string) {
  const r = brush(c), top = ground - 24, at = (dx: number, dy: number, w: number) => r(right ? x + 40 - dx - w : x + dx, top + dy, w, 1, colour);
  at(6, 7, 4); at(8, 6, 5); at(12, 5, 4);
}
type Garment = readonly [dx: number, dy: number, w: number, h: number, colour: string];
/** Small things from the nineties, laid over a standing lion that looks to the left. Counted from the top left corner of its 40 by 26 pixels. */
const INK = "#22292e";
const BUCKET_HAT: Garment[] = [[8, 2, 8, 1, "#ead9b4"], [7, 3, 10, 4, "#ead9b4"], [7, 6, 10, 1, "#c9705f"], [4, 7, 14, 2, "#cdb88d"]];
const CHAIN: Garment[] = [[8, 16, 1, 1, "#ffe9a0"], [9, 17, 1, 1, "#ffe9a0"], [10, 18, 1, 1, "#ffe9a0"], [13, 18, 1, 1, "#ffe9a0"], [14, 17, 1, 1, "#ffe9a0"], [15, 16, 1, 1, "#ffe9a0"], [11, 18, 2, 3, "#ffe9a0"]];
const BANDANA: Garment[] = [[5, 7, 8, 2, "#b8483f"], [12, 8, 2, 2, "#b8483f"], [14, 9, 3, 1, "#b8483f"], [14, 11, 2, 1, "#b8483f"], [6, 8, 1, 1, CREAM], [9, 7, 1, 1, CREAM], [11, 8, 1, 1, CREAM]];
const CHOKER: Garment[] = [[8, 16, 2, 1, INK], [9, 17, 6, 1, INK], [14, 16, 2, 1, INK], [16, 14, 1, 2, INK], [10, 18, 1, 1, "#ffe9a0"]];
const HOOP: Garment[] = [[11, 9, 2, 1, "#fff6d8"], [10, 10, 1, 2, "#fff6d8"], [13, 10, 1, 2, "#fff6d8"], [11, 12, 2, 1, "#fff6d8"]];
/** A scrunchie on the tail of a sitting lioness. */
const SCRUNCHIE: Garment[] = [[28, 9, 3, 4, "#e0679a"], [29, 10, 1, 2, "#f3a3c3"]];
/** A lion or lioness at the party. The lions themselves stay as they are. */
function reveller(c: Pixels, art: WhosHomeArt, x: number, ground: number, pose: "stand" | "sit", right: boolean, lift: number, she: boolean, clothes: Garment[]) {
  drawResident(c, art, x, ground, pose, right, 0, lift, she);
  const r = brush(c), top = ground - lift - (pose === "sit" ? 22 : 24);
  for (const [dx, dy, w, h, colour] of clothes) r(right ? x + 40 - dx - w : x + dx, top + dy, w, h, colour);
}
/* Up on the hind legs. Head and tail are the original pixels, only the body between them is new, in the same colours and thickness. */
const upright: Record<string, string> = { a: "#b65524", k: "#9a4522", o: "#ce6c29", g: "#e89433", e: "#ffbb49", d: "#ffd577", j: "#5d83a6", l: "#8fb0c9", v: "#42637f" };
const TORSO = [
  "aeeeeeeggo..", "aeeeeeeggo..", "adeeeeeggo..", "addeeeeggo..", "addeeeeggoa.", "addeeeeeggoa", "adeeeeeeggoa", "aeeeeeeeggoa", "agggeeeeggoa", "oeegaaeeggoa",
  "oeeek.oeeeka", "oeeek.oeeeka", "oeeek.oeeek.", "oeeek.oeeek.", "oeeek.oeeek.", "oeeek.oeeek.", "oeeek.oeeek.", "kggga.kggga.", "kaaaa.kaaaa.",
];
const ARM_OUT = ["..oooooo.", "keeeeeeea", "kgeeeeega", ".kaaaaaa."], ARM_UP = [".kkk.", "keega", "oeeea", "oeeea", "oeeea", "oeeea", "oeeea", ".oeeea", "..oeea"], ARM_DOWN = [".oooo", "oeeea", "oeeea", "keega", ".kaa."];
/** A dancer up on its hind legs: one paw in the air, then the other out in front. */
function dancer(c: Pixels, art: WhosHomeArt, x: number, ground: number, right: boolean, lift: number, she: boolean, up: boolean, waistcoat: boolean, clothes: Garment[]) {
  x = Math.round(x); ground = Math.round(ground);
  c.fillStyle = "rgba(90,60,35,.32)"; c.fillRect(x + (right ? 18 : 6), ground, 16, 2);
  c.save();
  c.translate(right ? x + 40 : x, ground - lift - 30);
  if (right) c.scale(-1, 1);
  const r = brush(c), sheet = she ? art.lioness : art.lion;
  c.drawImage(sheet, 25, 7, 12, 7, 18, 16, 12, 7);
  if (up) sprite(c, 14, 4, ARM_UP, upright);
  sprite(c, 8, 12, TORSO, upright);
  if (waistcoat) { r(12, 12, 6, 9, upright.j); r(17, 13, 1, 8, upright.v); r(12, 20, 6, 1, upright.v); r(12, 12, 1, 8, upright.l); r(14, 16, 2, 1, upright.l); r(8, 13, 1, 7, upright.j); }
  // The original head, without the shoulders below it.
  if (she) { c.drawImage(sheet, 3, 6, 13, 8, 3, 3, 13, 8); c.drawImage(sheet, 8, 14, 9, 3, 8, 11, 9, 3); } else c.drawImage(sheet, 3, 4, 14, 13, 3, 1, 14, 13);
  if (up) sprite(c, 6, 15, ARM_DOWN, upright); else sprite(c, 1, 14, ARM_OUT, upright);
  for (const [dx, dy, w, h, colour] of clothes) r(dx, dy, w, h, colour);
  c.restore();
}
/** The guest comes in from the left, then sits down. */
function guest(c: Pixels, art: WhosHomeArt, t: number, to: number, ground = FLOOR) {
  const from = 14, x = Math.min(to, from + t * 48);
  drawResident(c, art, x, ground, x < to ? "walk" : t < (to - from) / 48 + .5 ? "stand" : "sit", true, t);
}

/* draw(c, art, t, p): t counts the seconds in the room, p the seconds since it was last tapped (large when it wasn't). */
type Shape = "square" | "arch" | "round";
type View = "hills" | "roofs" | "trees" | "evening" | "night";
/** A window of its own for every home: its shape, the panes, what's outside and curtains if there are any. */
type Window = { x: number; y: number; w: number; h: number; shape?: Shape; across?: number; down?: number; view: View; frame?: string; curtains?: string; sill?: boolean };
type Home = { wall: string; paper?: "stripes" | "dots" | "tiles" | "bricks" | "panels"; ink?: string; trim?: string; floor: string; laid?: "boards" | "planks" | "check"; line: string; plant?: number; windows: Window[] };

function paintWindow(c: Pixels, { x, y, w, h, shape = "square", across = 2, down = 2, view, frame = "#285451", curtains, sill = true }: Window) {
  const r = brush(c);
  // The rows of the shape, `grow` pixels wider on every side.
  const rows = (grow: number, each: (x: number, y: number, w: number) => void) => {
    const W = w + grow * 2, H = h + grow * 2, R = W / 2;
    for (let j = 0; j < H; j++) {
      const up = shape === "square" ? 0 : Math.max(0, R - j - .5), low = shape === "round" ? Math.max(0, R - (H - j) + .5) : 0;
      const inset = Math.round(R - Math.sqrt(R * R - Math.max(up, low) ** 2));
      each(x - grow + inset, y - grow + j, W - inset * 2);
    }
  };
  rows(4, (X, Y, W) => r(X, Y, W, 1, "#bdad96")); rows(2, (X, Y, W) => r(X, Y, W, 1, frame));
  c.save(); c.beginPath(); rows(0, (X, Y, W) => c.rect(X, Y, W, 1)); c.clip();
  const low = y + h, sky = { hills: "#b0cbd0", roofs: "#c3d6d6", trees: "#bcd3cf", evening: "#e2b9a0", night: "#4c6480" }[view];
  r(x, y, w, h, sky);
  if (view === "hills") { r(x, low - 9, w, 9, "#c3cdb3"); r(x + w * .4, low - 12, w, 12, "#aebd9c"); }
  if (view === "trees") { r(x, low - 5, w, 5, "#aebd9c"); for (let i = 0; i < w / 13; i++) { const X = x + 3 + i * 13; r(X + 3, low - 12, 2, 9, "#83593b"); r(X - 1, low - 22 + i % 2 * 4, 10, 12, "#8bab82"); r(X + 1, low - 25 + i % 2 * 4, 6, 4, "#8bab82"); } }
  if (view === "evening") { r(x, low - 14, w, 8, "#edcfa6"); r(x + w / 2 - 5, low - 14, 10, 8, GOLD); r(x, low - 7, w, 7, "#8c8a94"); }
  if (view === "night") { r(x + w - 10, y + 5, 5, 5, "#f4ebd2"); for (let i = 0; i < 6; i++) r(x + (i * 17 + 4) % w, y + (i * 11 + 3) % 18, 1, 1, "#f4ebd2"); }
  if (view === "roofs" || view === "night") for (let i = 0; i < w / 9; i++) {
    const X = x + i * 9, H = 10 + (i * 7) % 9;
    r(X, low - H, 9, H, view === "night" ? ["#34475c", "#3c5168"][i % 2] : ["#c79a86", "#d9bf94", "#a8b8ac"][i % 3]); r(X + 1, low - H - 2, 7, 2, view === "night" ? "#2c3d50" : "#9b7466");
    for (let k = 0; k < 2; k++) r(X + 2 + k * 4, low - H + 3, 2, 3, view === "night" ? (i + k) % 3 ? GOLD : "#2c3d50" : "#f1e6cf");
  }
  for (let i = 1; i < across; i++) r(x + w * i / across - 1, y, 2, h, frame); for (let i = 1; i < down; i++) r(x, y + h * i / down - 1, w, 2, frame);
  c.restore();
  if (sill) { r(x - 6, y + h + 2, w + 12, 3, "#e1ceb0"); r(x - 6, y + h + 5, w + 12, 1, "#c4ae8c"); }
  if (curtains) {
    r(x - 9, y - 6, w + 18, 2, "#83593b");
    for (const X of [x - 7, x + w - 3]) { r(X, y - 4, 10, h + 9, curtains); for (const k of [2, 6]) { c.globalAlpha = .18; r(X + k, y - 4, 2, h + 9, P); c.globalAlpha = 1; } }
  }
}
/** Walls, floor and windows. Every home has its own, so no two doors open to the same place. */
function home(c: Pixels, art: WhosHomeArt, { wall, paper, ink = CREAM, trim = P, floor, laid = "boards", line, plant, windows }: Home) {
  const r = brush(c);
  r(0, 0, 270, 65, wall);
  if (paper === "stripes") for (let x = 3; x < 270; x += 12) r(x, 0, 5, 65, ink);
  if (paper === "dots") for (let y = 5, k = 0; y < 62; y += 8, k++) for (let x = 4 + k % 2 * 7; x < 270; x += 14) { r(x, y, 2, 2, ink); }
  if (paper === "tiles") { r(0, 26, 270, 39, ink); for (let y = 26; y < 65; y += 8) r(0, y, 270, 1, wall); for (let x = 5; x < 270; x += 10) r(x, 26, 1, 39, wall); }
  if (paper === "bricks") for (let y = 0, k = 0; y < 65; y += 6, k++) for (let x = k % 2 * 7 - 7; x < 270; x += 14) r(x, y, 13, 5, (x * 3 + k * 5) % 11 ? ink : wall);
  if (paper === "panels") { r(0, 40, 270, 25, ink); r(0, 38, 270, 2, trim); for (let x = 6; x < 270; x += 22) { r(x, 44, 16, 17, trim); r(x + 1, 45, 14, 15, ink); } }
  for (const window of windows) paintWindow(c, window);
  r(0, 67, 270, 23, floor); r(0, 65, 270, 2, "#b3a78d");
  if (laid === "boards") for (let x = 8; x < 270; x += 39) { r(x, 78, 17, 1, line); r(x + 20, 87, 9, 1, line); }
  if (laid === "planks") for (let k = 0; k < 4; k++) { r(0, 72 + k * 5, 270, 1, line); for (let x = 12 + k * 17 % 40; x < 270; x += 46) r(x, 68 + k * 5, 1, 4, line); }
  if (laid === "check") for (let k = 0; k < 3; k++) for (let x = (k % 2) * 12 - 4; x < 270; x += 24) r(x, 67 + k * 8, 12, 8, line);
  if (plant) drawPlant(c, art, plant, 39);
}

/** Everything that can happen behind a door. There is always another lion at home already. */
export const ROOMS: Room[] = [
  { title: "And stretch! And jump!", draw(c, art, t, p) {
    const r = brush(c), fast = p < 3 ? 2 : 1, beat = t * 2.4 * fast, step = Math.floor(beat) % 8, jump = step % 2 ? 1 : 0;
    home(c, art, { wall: "#e9c3bd", paper: "stripes", ink: "#f0d0c8", floor: "#ddd0b4", line: "#c9b591", windows: [{ x: 184, y: 14, w: 26, h: 26, shape: "round", view: "evening", sill: false }, { x: 60, y: 14, w: 26, h: 26, shape: "round", view: "evening", sill: false }] });
    // The television on its stand, with a video recorder below.
    r(108, 63, 54, 16, P); r(110, 65, 50, 12, "#a5764f"); r(116, 67, 30, 7, "#2b3a40"); r(119, 69, 14, 2, "#6d7b83"); r(138, 69, 5, 2, "#8fe0a0"); r(112, 79, 4, 4, P); r(154, 79, 4, 4, P);
    r(125, 10, 1, 8, P); r(121, 7, 4, 3, P); r(145, 9, 1, 9, P); r(146, 6, 4, 3, P);
    r(106, 17, 58, 46, P); r(108, 19, 54, 42, "#e6dcc6"); r(110, 21, 42, 38, P); r(155, 24, 4, 4, "#c9705f"); r(155, 32, 4, 4, P); for (let i = 0; i < 5; i++) r(154, 42 + i * 3, 6, 1, P);
    // The show: a studio in loud colours and a teacher who never gets tired.
    r(112, 23, 38, 34, "#7d6bb5"); r(112, 48, 38, 9, "#58c2bd"); r(115, 27, 6, 6, GOLD); r(141, 25, 7, 3, "#f08fb0"); r(139, 30, 7, 3, "#f08fb0"); r(114, 42, 4, 4, "#58c2bd");
    const side = step > 5, suit = "#f45f9c", dark = "#c93f7b", warm = "#ffd84a", mint = "#5ff0e0";
    c.save(); c.beginPath(); c.rect(112, 23, 38, 34); c.clip();
    dancer(c, art, side ? 104 : 117, 55, side, jump * 2, true, step < 4 ? jump === 1 : jump === 0, false, [
      [5, 5, 5, 1, mint], [6, 6, 8, 1, mint], [11, 7, 4, 1, mint],
      [9, 14, 8, 6, suit], [16, 14, 1, 6, dark], [9, 20, 8, 1, dark], [9, 13, 2, 1, suit], [14, 13, 2, 1, suit],
      [9, 25, 3, 3, warm], [15, 25, 3, 3, warm],
    ]);
    c.restore();
    const line = Math.floor(t * 9) % 34; c.globalAlpha = .18; r(112, 23 + line, 38, 2, CREAM); c.globalAlpha = 1;
    // Two mats, and everybody joins in, in headbands.
    r(56, 80, 48, 6, "#58a9a4"); r(56, 85, 48, 1, "#3f8783"); r(166, 80, 48, 6, "#8c7aa0"); r(166, 85, 48, 1, "#6d5c82");
    const there = t > 1.35, hop = Math.round(Math.abs(Math.sin(beat * Math.PI / 2)) * 7), away = step > 5;
    drawResident(c, art, 170, FLOOR + 1, "stand", away, t, hop); headband(c, 170, FLOOR + 1 - hop, away, "#f45f9c");
    if (there) { drawResident(c, art, 60, FLOOR + 1, "stand", !away, t, hop); headband(c, 60, FLOOR + 1 - hop, !away, "#2fb9b0"); }
    else guest(c, art, t, 60, FLOOR + 1);
  } },
  { title: "Shh, the cat's asleep.", draw(c, art, t, p) {
    const awake = p < 2.2;
    c.drawImage(art.sofa, 0, 0);
    brush(c)(14, 8, 62, 46, "#dfd0bc"); paintWindow(c, { x: 40, y: 12, w: 30, h: 36, across: 1, down: 2, view: "evening", curtains: "#8f9f8c" });
    cat(c, 112, 38, awake);
    if (awake) heart(c, 132, 30 - Math.min(14, p * 9)); else drawZeds(c, 121, 30, t);
    // Somebody has to keep the cat company. She only gets up for a purr.
    drawResident(c, art, 160, 86, awake ? "stand" : "sit", false, t, 0, true);
    guest(c, art, t, 58, 85);
  } },
  { title: "Oh, I love this song.", draw(c, art, t, p) {
    // A tap lifts the needle: everyone sits down until the song goes on.
    const r = brush(c), stopped = p < 1.8, beat = t * 3.2, music = !stopped;
    home(c, art, { wall: "#e2c9a9", floor: "#dad2b7", line: "#c5bba0", plant: 219, windows: [{ x: 60, y: 14, w: 24, h: 38, shape: "arch", down: 3, view: "night" }, { x: 184, y: 14, w: 24, h: 38, shape: "arch", down: 3, view: "night" }] });
    // Evening: the warm room in petrol, so the lions stand out.
    c.globalCompositeOperation = "multiply"; r(0, 0, 270, 90, "#4a8f96"); c.globalCompositeOperation = "source-over";
    // Two sleeves on the wall.
    for (const [x, a, b] of [[114, "#7fa79a", GOLD], [134, "#c98a72", CREAM]] as const) { r(x, 9, 13, 13, P); r(x + 1, 10, 11, 11, a); r(x + 4, 13, 5, 5, b); }
    c.save();
    c.translate(0, -5);
    // Sideboard full of records.
    r(106, 51, 52, 27, P); r(108, 53, 48, 21, "#a5764f"); r(110, 56, 44, 16, "#5f3f2c"); r(110, 78, 3, 4, P); r(151, 78, 3, 4, P);
    ["#c98a72", "#7fa79a", "#f3d996", "#8c7aa0", "#e2b08c", "#5e8a86", "#d9d4b8", "#b8604a"].forEach((f, i) => { r(112 + i * 5, 58 + i % 2, 4, 14 - i % 2, f); });
    // Player with its lid up, seen a little from above.
    r(114, 45, 34, 6, P); r(115, 46, 32, 3, "#c98a72"); r(146, 28, 2, 18, P); r(116, 28, 31, 1, "#86a8a3"); c.globalAlpha = .35; r(116, 29, 30, 13, "#bcd8d2"); c.globalAlpha = 1;
    r(118, 42, 20, 4, "#22292e"); r(120, 41, 16, 6, "#22292e"); r(126, 43, 4, 2, GOLD);
    const turn = stopped ? 0 : Math.floor(t * 8) % 4; r([120, 123, 132, 134][turn], [44, 42, 42, 44][turn], 3, 1, "#6d7b83");
    r(141, 40, 2, 5, "#d9d4b8"); r(stopped ? 139 : 134, 40, 8, 1, "#d9d4b8");
    c.restore();
    // A mirror ball throws slow spots of light over the wall and the floor.
    for (let i = 0; i < 34; i++) {
      const x = ((i * 173 + (i * i * 37) % 101 + t * (music ? 9 : 0)) % 290) - 10, y = (i * i * 13 + i * 31) % 84;
      c.globalAlpha = .3 + (i % 3) * .14; r(x, y, i % 4 ? 3 : 4, 2, ["#ffe2a0", "#f6b8a8", "#cfe6e0"][i % 3]);
    }
    c.globalAlpha = 1;
    r(159, 0, 1, 7, CREAM); r(156, 7, 7, 15, "#c4cfd6"); r(154, 8, 11, 13, "#c4cfd6"); r(153, 9, 13, 11, "#c4cfd6"); r(152, 11, 15, 7, "#c4cfd6");
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) if ((x % 4 || y % 4) && (x + y * 2 + (music ? Math.floor(t * 3) : 0)) % 3 === 0) r(153 + x * 3, 8 + y * 3, 2, 2, (x + y) % 2 ? CREAM : "#7e8f9b");
    if (music) for (let i = 0; i < 4; i++) { const q = (t * .35 + i / 4) % 1; c.globalAlpha = q > .8 ? .4 : 1; note(c, 126 + (i - 1.5) * (8 + q * 26) + Math.sin(q * 6) * 3, 34 - q * 26, i % 2 === 1, CREAM); }
    c.globalAlpha = 1;

    // Everyone hops to the same beat, each in their own way.
    const hop = (offset: number, height: number, slow = 1) => music ? Math.round(Math.abs(Math.sin((beat / slow + offset) * Math.PI / 2)) * height) : 0;
    const pose = music ? "stand" : "sit", swing = music && Math.floor(beat / 8) % 2 === 1;
    // At the back, on both sides of the player.
    reveller(c, art, 58, 75, pose, true, hop(0, 3), true, BANDANA);
    reveller(c, art, 170, 75, pose, false, hop(1, 2), false, BUCKET_HAT);
    // A couple in front, up on their hind legs, who turn away from each other and back again.
    const up = Math.floor(beat / 2) % 2 === 0;
    if (music) {
      dancer(c, art, 92, 86, !swing, hop(1, 3), false, up, true, []);
      dancer(c, art, 130, 86, swing, hop(0, 3), true, !up, false, HOOP.map(([x, y, w, h, colour]) => [x, y - 3, w, h, colour]));
    } else {
      reveller(c, art, 93, 86, pose, true, 0, false, CHAIN);
      reveller(c, art, 134, 86, pose, false, 0, true, HOOP);
    }
    // One sits this song out.
    reveller(c, art, 180, 88, "sit", false, hop(0, 1, 2), true, [...HOOP, ...SCRUNCHIE]);
    if (t > 1.2) reveller(c, art, 48, 88, pose, true, hop(.5, 4), false, []); else guest(c, art, t, 48, 88);
  } },
  { title: "Coming to the lake?", draw(c, art, t, p) {
    const r = brush(c), s = p < 1.5 ? 3 : 1;
    home(c, art, { wall: "#c9d9de", paper: "dots", ink: "#dbe6e8", floor: "#d8c7a4", laid: "planks", line: "#c4b08a", windows: [{ x: 196, y: 12, w: 24, h: 34, across: 1, view: "trees", frame: "#faf5e8", curtains: "#f3d996" }, { x: 44, y: 12, w: 24, h: 34, across: 1, view: "trees", frame: "#faf5e8", curtains: "#f3d996" }] });
    // A picture of the lake and a goldfish that stays at home.
    r(96, 14, 38, 26, "#a5764f"); r(98, 16, 34, 22, "#c3dbe0"); r(98, 24, 34, 5, "#8bab82"); r(104, 21, 10, 3, "#8bab82"); r(98, 28, 34, 10, "#6fa9b8"); r(122, 18, 4, 4, GOLD); r(103 + (p < 1.5 ? 1 : 0), 31, 8, 1, CREAM); r(116, 34, 9, 1, CREAM); r(118, 27, 1, 5, P); r(114, 32, 10, 2, "#83593b");
    r(140, 57, 42, 3, "#a5764f"); r(140, 60, 42, 1, "#83593b"); r(144, 60, 3, 22, "#a5764f"); r(175, 60, 3, 22, "#a5764f");
    r(149, 34, 24, 23, "#7fa8ab"); r(147, 38, 28, 15, "#7fa8ab"); r(150, 36, 22, 20, "#d5e8e6"); r(148, 39, 26, 13, "#d5e8e6"); r(149, 41, 24, 11, "#9cc9cd"); r(151, 52, 20, 3, "#9cc9cd"); r(152, 54, 18, 2, "#d8b77c");
    r(166, 46, 1, 8, "#6e9668"); r(168, 48, 1, 6, "#85a677");
    const w = (t * s * .16) % 2, x = 151 + (w < 1 ? w : 2 - w) * 13, y = 46 + Math.round(Math.sin(t * 2)), f = "#e8893c";
    r(x + 1, y, 5, 3, f); r(w < 1 ? x - 1 : x + 6, y - 1, 2, 5, "#f0a868"); r(w < 1 ? x + 5 : x + 1, y, 1, 1, P);
    for (let i = 0; i < 2; i++) { const q = (t * .5 * s + i * .5) % 1; r(160 + i * 4, 50 - q * 9, 1, 1, CREAM); }
    // Ready to go, with a towel and a swimming ring.
    dancer(c, art, 184, 84, false, p < 1.5 ? Math.round(Math.abs(Math.sin(p * 9)) * 4) : 0, true, p < 1.5, false, [
      [13, 12, 5, 9, "#5d83a6"], [13, 14, 5, 1, CREAM], [13, 18, 5, 1, CREAM],
      ...[0, 1, 2, 3, 4].map(i => [5 + i * 3, 20, 3, 4, i % 2 ? CREAM : "#c9705f"] as const), [6, 23, 13, 1, "#a94f43"],
    ]);
    guest(c, art, t, 74);
  } },
  { title: "It's watering day.", draw(c, art, t, p) {
    const r = brush(c), pour = t > .8, grow = p < 2 ? 3 : 0;
    home(c, art, { wall: "#d5dcc4", floor: "#d9bfa0", laid: "check", line: "#c9a988", windows: [{ x: 34, y: 6, w: 202, h: 44, across: 9, down: 2, view: "hills", frame: "#faf5e8" }] });
    r(108, 27, 70, 2, "#a5764f"); r(108, 29, 70, 1, "#83593b");
    // Hanging and standing plants everywhere.
    for (const [x, f] of [[114, "#6e9668"], [134, "#85a677"], [158, "#5f8a6a"]] as const) {
      r(x, 21, 10, 6, "#b56f4c"); r(x - 1, 20, 12, 2, "#cf9664"); r(x - 2, 14 - (grow && 2), 6, 6 + (grow && 2), f); r(x + 4, 11 - grow, 6, 9 + grow, f); r(x + 9, 16, 4, 14 + grow, f); r(x - 3, 18, 3, 8 + grow, f);
    }
    drawPlant(c, art, 106, 50 - grow); drawPlant(c, art, 128, 54);
    // The can in the lion's mouth.
    drawResident(c, art, 172, FLOOR, "stand", false, t, 0, true);
    r(159, 64, 14, 10, P); r(160, 65, 12, 8, "#7fa79a"); r(161, 66, 3, 6, "#a8ccc2"); r(154, 63, 5, 2, P); r(152, 61, 3, 4, P); r(171, 61, 2, 4, P); r(166, 60, 6, 2, P);
    if (pour) for (let i = 0; i < 6; i++) { const q = (t * 1.7 + i / 6) % 1; r(151 - q * 6 - i % 2, 65 + q * q * 12, 1, 2, "#6fa9b8"); }
    guest(c, art, t, 62);
  } },
  { title: "Nearly online…", draw(c, art, t, p) {
    const r = brush(c), q = (t % 9) / 7, on = t % 9 > 7 || p < 2;
    c.drawImage(art.desk, 0, 0);
    r(14, 8, 62, 46, "#e4d7bc"); for (const x of [36, 58, 80, 102]) paintWindow(c, { x, y: 14, w: 14, h: 28, across: 1, down: 3, view: "roofs", frame: "#5d83a6" });
    // A bigger look at the screen, dialling in.
    r(140, 8, 52, 34, P); r(142, 10, 48, 30, "#d9d4b8"); r(145, 13, 42, 22, "#1e5553"); r(182, 37, 4, 1, on ? "#e8893c" : "#7fa79a"); r(158, 42, 16, 4, P);
    if (on) { r(160, 17, 3, 3, GOLD); r(170, 17, 3, 3, GOLD); r(158, 25, 2, 2, GOLD); r(160, 27, 13, 2, GOLD); r(173, 25, 2, 2, GOLD); }
    else { r(149, 17, 34, 7, "#a8ccc2"); r(150, 18, 32, 5, "#1e5553"); for (let i = 0; i < Math.floor(q * 8); i++) r(151 + i * 4, 19, 3, 3, GOLD); for (let i = 0; i < 1 + Math.floor(t * 2) % 4; i++) r(158 + i * 5, 28, 2, 2, "#a8ccc2"); }
    // She has been waiting on that chair for a while.
    drawResident(c, art, 88, 45, "sit", true, t, on ? Math.round(Math.abs(Math.sin(t * 7)) * 3) : 0, true);
    guest(c, art, t, 78);
  } },
  { title: "Too many cooks? Never.", draw(c, art, t, p) {
    const r = brush(c), busy = p < 2 ? 1.6 : 1, chop = Math.floor(t * 5 * busy) % 2, stir = Math.sin(t * 3 * busy);
    home(c, art, { wall: "#d9e2d2", paper: "tiles", ink: "#edeee2", floor: "#d6cdb4", laid: "check", line: "#b9c4b4", plant: 226, windows: [{ x: 62, y: 10, w: 26, h: 30, across: 1, down: 2, view: "roofs", frame: "#a94f43" }] });
    // Shelf with cups and jars, and a row of ladles on hooks.
    r(100, 22, 52, 2, "#a5764f"); r(100, 24, 52, 1, "#83593b");
    for (const [x, f] of [[104, "#c98a72"], [114, "#f3d996"], [124, "#7fa79a"]] as const) { r(x, 15, 6, 7, f); r(x + 6, 17, 2, 3, f); }
    r(136, 11, 5, 11, "#e8d3b0"); r(137, 9, 3, 2, "#a5764f"); r(144, 14, 5, 8, "#8fae84");
    r(164, 16, 34, 2, P); for (const [x, h] of [[168, 9], [178, 7], [188, 10]] as const) { r(x, 18, 1, h, P); r(x - 2, 18 + h, 5, 4, "#c98a72"); }
    // Three cooks behind the counter: one chops, one stirs, one flips pancakes.
    const apron = (colour: string, band: string): Garment[] => [[8, 13, 7, 8, colour], [8, 13, 7, 1, band], [11, 10, 1, 3, colour]];
    dancer(c, art, 72, 76, true, 0, false, false, false, apron("#c9705f", CREAM));
    dancer(c, art, 151, 76, false, stir > 0 ? 1 : 0, true, false, false, apron("#5e8a86", GOLD));
    const flight = (t * .55 * busy) % 1, high = flight < .6 ? Math.sin(flight / .6 * Math.PI) * (p < 2 ? 34 : 22) : 0;
    dancer(c, art, 186, 76, false, flight > .92 ? 1 : 0, false, false, false, [[6, -4, 9, 4, CREAM], [5, -3, 11, 2, CREAM], [7, 0, 7, 3, CREAM], [7, 2, 7, 1, "#d9c9a5"], [9, -3, 1, 4, "#e5d9bd"], [12, -3, 1, 4, "#e5d9bd"]]);
    // Pan and pancake.
    r(176, 63, 14, 2, "#22292e"); r(178, 65, 10, 1, "#22292e");
    r(178, 61 - high, 10, 2, "#e8b45a"); r(179, 60 - high, 8, 1, "#f7dc94");
    // The counter.
    r(82, 67, 130, 19, P); r(80, 66, 134, 3, "#a5764f"); r(80, 69, 134, 1, "#83593b"); r(84, 70, 126, 14, "#e9dcc2");
    for (const x of [114, 145, 176]) r(x, 70, 1, 14, "#c9b591"); for (const x of [98, 129, 160, 190]) r(x - 3, 73, 7, 2, P);
    // Chopping board, carrots and a knife.
    r(104, 64, 19, 2, "#d8b077"); r(117, 62, 5, 2, "#e8893c"); r(122, 61, 2, 2, "#6e9668"); r(106, 63, 2, 1, "#e8893c"); r(109, 63, 2, 1, "#e8893c");
    r(109, 60 + chop, 3, 2, "#5f3f2c"); r(112, 60 + chop, 5, 3, "#c4cfd6");
    // The big pot, with a spoon that goes round.
    r(130, 54, 20, 12, P); r(132, 56, 16, 8, "#b8604a"); r(133, 57, 2, 6, "#d3826a"); r(127, 57, 3, 3, P); r(150, 57, 3, 3, P); r(129, 53, 22, 2, P); r(131, 53, 18, 1, "#f0c078");
    for (let i = 0; i < 8; i++) r(141 + stir * 4 + i * .9, 52 - i, 2, 1, "#a5764f");
    for (let i = 0; i < (p < 2 ? 7 : 4); i++) { const q = (t * .45 + i * .27) % 1; c.globalAlpha = .75 * (1 - q); r(131 + (i * 7) % 15 + Math.round(Math.sin(q * 7 + i) * 2), 43 - q * 27, 4 - (q > .6 ? 2 : 0), 3, CREAM); } c.globalAlpha = 1;
    guest(c, art, t, 44, 87);
  } },
  { title: "Just moved in.", draw(c, art, t, p) {
    const r = brush(c), up = p < 2.4 ? Math.min(7, p * 24) : Math.sin(t * .9) > .75 ? 3 : 0;
    home(c, art, { wall: "#d3a896", paper: "bricks", ink: "#c99684", floor: "#d8c7a4", laid: "planks", line: "#c0a77f", windows: [{ x: 74, y: 8, w: 52, h: 36, across: 4, down: 3, view: "roofs", frame: "#22292e", sill: false }, { x: 144, y: 8, w: 52, h: 36, across: 4, down: 3, view: "roofs", frame: "#22292e", sill: false }] });
    const carton = (x: number, y: number, w: number, h: number) => { r(x, y, w, h, "#8a623f"); r(x + 1, y + 1, w - 2, h - 2, "#c99b67"); r(x + 1, y + 1, w - 2, 3, "#ddb583"); r(x + w / 2 - 2, y + 1, 4, h - 2, "#eed3a4"); };
    carton(126, 38, 22, 17);
    // Somebody has already found the best box.
    c.save(); c.beginPath(); c.rect(100, 0, 60, 38); c.clip(); sprite(c, 130, 39 - up, CAT.slice(0, 6).map(row => row.slice(0, 11)), catColours); if (up > 2) { r(134, 43 - up, 2, 1, GOLD); r(137, 43 - up, 2, 1, GOLD); } c.restore();
    carton(110, 55, 26, 25); carton(137, 55, 24, 25);
    r(116, 66, 6, 5, "#8a623f"); r(118, 63, 2, 3, "#8a623f");
    drawResident(c, art, 166, FLOOR, "sit", false, t, 0, true); drawKey(c, 156, FLOOR - 13);
    guest(c, art, t, 66);
  } },
  { title: "Always room for one more.", draw(c, art, t, p) {
    const r = brush(c), here = t > 1.3, cheers = p < 1.8 || (t > 1.6 && t < 3.6), clink = cheers ? Math.floor(t * 4) % 2 : 0;
    home(c, art, { wall: "#c5b7a0", paper: "panels", ink: "#8f9f8c", trim: "#7c8d7b", floor: "#cbb08a", laid: "planks", line: "#b0936c", windows: [{ x: 52, y: 8, w: 28, h: 24, across: 3, down: 1, view: "night", frame: "#83593b", curtains: "#a94f43", sill: false }, { x: 206, y: 8, w: 28, h: 24, across: 3, down: 1, view: "night", frame: "#83593b", curtains: "#a94f43", sill: false }] });
    // Two pictures and a lamp low over the table.
    r(98, 14, 17, 13, P); r(99, 15, 15, 11, "#7fa79a"); r(99, 22, 15, 4, "#5e8a86"); r(108, 17, 3, 3, GOLD); r(181, 12, 13, 16, P); r(182, 13, 11, 14, CREAM); r(185, 17, 5, 6, "#c9705f");
    c.globalAlpha = .22; for (let i = 0; i < 9; i++) r(138 - i * 5, 19 + i * 5, 22 + i * 10, 5, "#fff1c4"); c.globalAlpha = 1;
    r(148, 0, 1, 10, P); r(143, 10, 11, 2, P); r(140, 12, 17, 3, P); r(137, 15, 23, 3, P); r(141, 13, 15, 2, "#c9705f"); r(139, 15, 19, 2, "#c9705f"); r(144, 18, 9, 2, "#f7e5b3");
    // Everyone at the table. When someone joins, or the room is tapped, they raise a glass.
    const glass: Garment[] = cheers ? [[15, -1, 4, 4, "#c4dfe0"], [15, 1, 4, 2, "#c9705f"], [16, 3, 2, 1, "#c4dfe0"]] : [];
    for (const [x, right, she, beat] of [[73, true, false, 0], [116, false, true, 1], [135, true, true, 0], [181, false, false, 1]] as const)
      dancer(c, art, x, 75, right, cheers && clink === beat ? 1 : 0, she, cheers, false, glass);
    // The long table with a cloth.
    r(88, 81, 4, 6, "#83593b"); r(206, 81, 4, 6, "#83593b");
    r(83, 65, 132, 3, P); r(84, 65, 130, 2, CREAM); r(84, 67, 130, 14, "#ead9b4"); r(84, 80, 130, 1, "#cdb88d"); for (let x = 90; x < 212; x += 8) r(x, 76, 4, 2, "#c9705f");
    // Plates, candles, bread and a big bowl of spaghetti.
    for (const x of [100, 121, 163, 187]) { r(x, 63, 11, 2, "#7fa79a"); r(x + 3, 62, 5, 1, "#e8893c"); }
    for (const x of [115, 180]) { const f = Math.floor(t * 6 + x) % 2; r(x, 57, 2, 8, CREAM); r(x - 1, 64, 4, 1, P); r(x, 54 - f, 2, 3 + f, GOLD); }
    r(137, 59, 21, 6, "#5e8a86"); r(139, 64, 17, 1, "#42637f"); r(139, 57, 17, 2, "#f3d996"); r(142, 56, 11, 1, "#f3d996"); r(144, 57, 2, 1, "#c9705f"); r(150, 57, 2, 1, "#c9705f");
    for (let i = 0; i < 3; i++) { const q = (t * .4 + i * .33) % 1; c.globalAlpha = .7 * (1 - q); r(141 + i * 5 + Math.round(Math.sin(q * 7 + i)), 53 - q * 18, 3, 2, CREAM); } c.globalAlpha = 1;
    if (here) dancer(c, art, 46, 87, true, 0, false, cheers, false, glass); else guest(c, art, t, 46, 87);
  } },
  { title: "First to eleven wins.", draw(c, art, t, p) {
    const r = brush(c);
    home(c, art, { wall: "#b9c3cf", paper: "stripes", ink: "#c3ccd7", floor: "#cfc3aa", line: "#b5a88c", windows: [{ x: 92, y: 10, w: 34, h: 34, shape: "round", view: "roofs", frame: "#83593b", sill: false }] });
    // An old television with a game everyone knows.
    r(150, 62, 54, 16, P); r(152, 64, 50, 10, "#a5764f"); r(154, 78, 4, 4, P); r(196, 78, 4, 4, P);
    r(166, 14, 1, 11, P); r(162, 11, 4, 3, P); r(178, 12, 1, 13, P); r(179, 10, 4, 2, P);
    r(150, 24, 54, 38, P); r(152, 26, 50, 34, "#c98a72"); r(155, 29, 37, 28, P); r(157, 31, 33, 24, "#17302f"); r(195, 32, 4, 4, CREAM); r(195, 40, 4, 4, CREAM); for (let i = 0; i < 4; i++) r(194, 48 + i * 2, 6, 1, P);
    for (let i = 0; i < 6; i++) r(173, 32 + i * 4, 1, 2, "#7fa79a");
    const s = p < 2 ? 2.6 : 1.1, tri = (v: number) => Math.abs((v % 2) - 1), bx = 160 + tri(t * s) * 25, by = 33 + tri(t * s * .73 + .3) * 18;
    r(bx, by, 2, 2, GOLD); r(158, Math.max(32, Math.min(47, by - 3)), 1, 7, CREAM); r(188, Math.max(32, Math.min(47, by - 3)), 1, 7, CREAM);
    // Two joysticks on long cords. She has one, the other is free until our lion picks it up.
    const plays = t > 3, wild = p < 2, hop = (o: number) => wild ? Math.round(Math.abs(Math.sin(t * 9 + o)) * 3) : 0, tilt = (o: number) => Math.round(Math.sin(t * (wild ? 11 : 4) + o));
    const joystick = (dx: number, dy: number, lean: number): Garment[] => [[dx, dy + 6, 10, 4, P], [dx, dy + 6, 10, 1, "#42637f"], [dx + 1, dy + 4, 2, 2, "#c9705f"], [dx + 5, dy + 2, 2, 4, "#17302f"], [dx + 5 + lean, dy - 1, 2, 3, "#17302f"]];
    r(145, 70, 1, 9, P); r(145, 79, 9, 1, P);
    dancer(c, art, 98, 80, true, hop(0), true, false, false, joystick(-7, 11, tilt(0)));
    const x = plays ? 106 : 112; if (plays) r(x, 77, 1, 9, P); r(x, 86, 159 - x, 1, P); r(158, 82, 1, 5, P);
    if (plays) dancer(c, art, 60, 87, true, hop(2), false, false, false, joystick(-7, 11, tilt(2)));
    else { guest(c, art, t, 60, 87); for (const [dx, dy, w, h, colour] of joystick(103, 78, 0)) r(dx, dy, w, h, colour); }
  } },
  { title: "Has anyone seen my sock?", draw(c, art, t, p) {
    const r = brush(c), wind = p < 2 ? 3 : 1, line = (x: number) => 40 + Math.round(5 * (1 - ((x - 135) / 78) ** 2));
    home(c, art, { wall: "#c7dbe0", paper: "tiles", ink: "#e3edec", floor: "#c8d3cf", laid: "check", line: "#a9bcb8", windows: [{ x: 74, y: 7, w: 120, h: 12, across: 5, down: 1, view: "hills", frame: "#faf5e8" }] });
    // The washing line, from hook to hook.
    r(74, 40, 3, 5, P); r(212, 38, 3, 5, P); for (let x = 76; x < 213; x++) r(x, line(x), 1, 1, P);
    // Everything on it sways, more when the room is tapped.
    const hang = (x: number, w: number, i: number, rows: [dx: number, w: number, h: number, colour: string][]) => {
      let y = line(x + w / 2);
      for (const [dx, width, h, colour] of rows) for (let k = 0; k < h; k++, y++) r(x + dx + Math.sin(t * 2 * wind + i) * (y - 44) * .06 * wind, y, width, 1, colour);
      r(x + 1, line(x + 1) - 1, 1, 3, "#a5764f"); r(x + w - 2, line(x + w - 2) - 1, 1, 3, "#a5764f");
    };
    hang(84, 14, 0, [[0, 14, 3, "#7fa79a"], [0, 14, 2, CREAM], [0, 14, 9, "#7fa79a"], [0, 14, 2, CREAM], [0, 14, 2, "#7fa79a"]]);
    hang(111, 18, 1, [[4, 10, 1, "#a94f43"], [0, 18, 5, "#c9705f"], [4, 10, 3, "#c9705f"], [4, 10, 2, CREAM], [4, 10, 7, "#c9705f"]]);
    hang(134, 12, 2, [[0, 12, 2, "#42637f"], [0, 12, 4, "#5d83a6"]]); hang(134, 5, 2, [[0, 5, 6, "#5d83a6"], [0, 5, 13, "#5d83a6"], [0, 5, 1, "#8fb0c9"]]); hang(141, 5, 2, [[0, 5, 6, "#5d83a6"], [0, 5, 13, "#5d83a6"], [0, 5, 1, "#8fb0c9"]]);
    hang(151, 5, 3, [[0, 5, 2, CREAM], [0, 5, 6, GOLD], [-2, 7, 3, GOLD]]);
    // One on a stool with the pegs, one with the other sock and the basket.
    r(166, 73, 18, 2, "#a5764f"); r(168, 75, 2, 10, "#83593b"); r(180, 75, 2, 10, "#83593b");
    dancer(c, art, 161, 72, false, Math.sin(t * 3) > .6 ? 1 : 0, true, true, false, []);
    r(98, 74, 24, 11, "#83593b"); r(99, 75, 22, 9, "#c99b67"); for (let i = 0; i < 5; i++) r(101 + i * 4, 76 + i % 2 * 3, 2, 4, "#a5764f"); r(102, 71, 9, 3, CREAM); r(109, 70, 9, 4, "#e2b08c");
    if (t > 1.3) dancer(c, art, 50, 86, true, 0, false, false, false, [[-1, 15, 4, 7, GOLD], [-3, 20, 5, 3, GOLD], [-1, 15, 4, 1, CREAM]]); else guest(c, art, t, 50, 86);
  } },
  { title: "Is this green or blue?", draw(c, art, t, p) {
    const r = brush(c), colours = ["#7fa79a", "#7f9fb8"], roll = (o: number) => Math.round(Math.abs((t * .7 + o) % 2 - 1) * 24);
    home(c, art, { wall: "#ead6bd", floor: "#dad2b7", line: "#c5bba0", windows: [{ x: 28, y: 14, w: 38, h: 34, view: "hills" }, { x: 204, y: 14, w: 38, h: 34, view: "hills" }] });
    // The new colour grows stripe by stripe. A tap tries the other one.
    const first = Math.min(6, Math.floor(t * .7) + 2);
    for (let i = 0; i < 8; i++) if (i < first || i > 7 - Math.min(2, first - 2)) r(94 + i * 11, 10 + (i * 5) % 4, 12, 43 - (i * 3) % 5, p < 3 ? colours[1] : colours[0]);
    for (const [x, h] of [[101, 5], [126, 8], [170, 4]] as const) r(x, 49, 1, h, p < 3 ? colours[1] : colours[0]);
    // Newspaper on the floor, a ladder, two pots of paint.
    r(84, 82, 106, 5, "#efe6d2"); for (let x = 88; x < 186; x += 9) r(x, 84, 6, 1, "#c9b591");
    r(130, 34, 2, 50, "#a5764f"); r(146, 34, 2, 50, "#a5764f"); r(129, 32, 20, 3, "#83593b"); for (let y = 42; y < 82; y += 8) r(132, y, 14, 2, "#c99b67");
    for (const [x, colour] of [[133, colours[0]], [112, colours[1]]] as const) { const y = x === 133 ? 22 : 75; r(x, y, 12, 10, P); r(x + 1, y + 1, 10, 2, colour); r(x + 1, y + 4, 10, 5, "#d9d4b8"); r(x + 3, y + 3, 2, 4, colour); }
    // Two painters with rollers on long poles.
    const roller = (x: number, y: number, ground: number) => { r(x, y + 5, 1, ground - 22 - y, "#83593b"); r(x - 5, y, 11, 5, P); r(x - 4, y + 1, 9, 3, p < 3 ? colours[1] : colours[0]); };
    const splash: Garment[] = [[10, 16, 2, 2, colours[0]], [13, 19, 1, 1, colours[1]], [9, 27, 2, 1, colours[0]]];
    roller(174, 12 + roll(0), 84); dancer(c, art, 158, 84, false, 0, true, true, false, splash);
    if (t > 1.3) { roller(94, 12 + roll(.8), 86); dancer(c, art, 70, 86, true, 0, false, true, false, splash); } else guest(c, art, t, 70, 86);
  } },
  { title: "It only needs a new bell.", draw(c, art, t, p) {
    const r = brush(c), ring = p < 1.6, spin = t * (ring ? 9 : 2.5);
    home(c, art, { wall: "#e6d3a3", paper: "panels", ink: "#dcc794", trim: "#c6af78", floor: "#e6dcc4", laid: "check", line: "#cdbd98", windows: [{ x: 66, y: 9, w: 24, h: 24, shape: "arch", across: 2, down: 1, view: "trees", frame: "#a94f43", sill: false }, { x: 182, y: 9, w: 24, h: 24, shape: "arch", across: 2, down: 1, view: "trees", frame: "#a94f43", sill: false }] });
    // Tools on the wall and coats by the door.
    r(118, 12, 46, 22, "#83593b"); r(119, 13, 44, 20, "#c99b67"); r(123, 16, 2, 13, P); r(121, 15, 6, 3, P); r(132, 16, 3, 13, "#c9705f"); r(131, 24, 5, 6, "#a94f43"); r(141, 16, 6, 6, P); r(143, 18, 2, 2, "#c99b67"); r(143, 22, 2, 8, P); r(153, 16, 7, 7, P); r(155, 18, 3, 3, "#c99b67");
    // The bicycle, up on a stand.
    const wheel = (x: number, y: number, turn: number) => {
      for (let i = 0; i < 48; i++) { const a = i * Math.PI / 24; r(x + Math.cos(a) * 11, y + Math.sin(a) * 11, 2, 2, "#22292e"); }
      for (let i = 0; i < 3; i++) for (let k = -9; k < 10; k += 2) r(x + Math.cos(turn + i * Math.PI / 3) * k, y + Math.sin(turn + i * Math.PI / 3) * k, 1, 1, "#8796a0");
      r(x - 1, y - 1, 3, 3, P);
    };
    const bar = (x: number, y: number, X: number, Y: number, colour: string) => { const n = Math.max(Math.abs(X - x), Math.abs(Y - y)); for (let i = 0; i <= n; i++) r(x + (X - x) * i / n, y + (Y - y) * i / n, 2, 2, colour); };
    r(136, 71, 3, 13, "#6d7b83"); r(129, 84, 17, 2, "#6d7b83");
    wheel(116, 70, spin); wheel(160, 70, 0);
    bar(116, 70, 137, 71, "#c9705f"); bar(116, 70, 128, 54, "#c9705f"); bar(128, 54, 137, 71, "#c9705f"); bar(128, 55, 151, 53, "#c9705f"); bar(137, 71, 152, 55, "#c9705f"); bar(150, 47, 160, 70, "#c9705f");
    r(127, 49, 2, 6, P); r(122, 47, 11, 3, "#5f3f2c"); r(146, 45, 9, 2, P); r(145, 45, 3, 3, "#5f3f2c"); r(135, 69, 6, 6, P); r(137, 71, 2, 2, GOLD);
    // The bell, loud when tapped.
    r(152, 41, 5, 4, GOLD); r(153, 40, 3, 1, "#fff6d8");
    if (ring) for (const [dx, dy] of [[-4, -4], [2, -7], [8, -4]] as const) r(153 + dx, 40 + dy - Math.floor(p * 6) % 2, dx === 2 ? 1 : 2, dx === 2 ? 4 : 2, P);
    // One holds a spanner, the other brings a hand.
    const work = Math.floor(t * 2.5) % 2;
    dancer(c, art, 168, 85, false, 0, true, false, false, [[-3, 13 + work, 5, 2, "#8796a0"], [-5, 11 + work, 3, 2, "#8796a0"], [-5, 15 + work, 3, 2, "#8796a0"], [9, 13, 6, 8, "#5d83a6"], [9, 13, 1, 8, "#8fb0c9"]]);
    if (t > 1.3) dancer(c, art, 62, 85, true, ring && work ? 2 : 0, false, ring, false, []); else guest(c, art, t, 62, 85);
    r(194, 78, 16, 8, P); r(195, 79, 14, 6, "#c9705f"); r(199, 75, 6, 3, P); r(200, 76, 4, 2, "#c9705f");
  } },
  { title: "Who ate all the popcorn?", draw(c, art, t, p) {
    const r = brush(c), film = t % 12, near = Math.min(1, film / 5), kiss = film > 5.4;
    home(c, art, { wall: "#cfd8d2", paper: "dots", ink: "#e2e8e0", floor: "#d2c8b4", laid: "planks", line: "#b9ae98", windows: [{ x: 56, y: 12, w: 18, h: 40, across: 1, down: 3, view: "night", curtains: "#c98a72", sill: false }, { x: 196, y: 12, w: 18, h: 40, across: 1, down: 3, view: "night", curtains: "#c98a72", sill: false }] });
    c.globalCompositeOperation = "multiply"; r(0, 0, 270, 90, "#6c84ab"); c.globalCompositeOperation = "source-over";
    // The film: two lions meet under a big moon, in old brown and cream.
    r(90, 4, 90, 3, P); r(92, 7, 86, 45, P); r(94, 7, 82, 43, "#efe3c4");
    c.save(); c.beginPath(); c.rect(96, 9, 78, 39); c.clip();
    r(96, 9, 78, 39, "#a99a80"); r(127, 11, 16, 16, "#f4ebd2"); r(125, 13, 20, 12, "#f4ebd2"); for (const [x, y] of [[102, 14], [112, 20], [158, 13], [167, 22]] as const) r(x, y, 1, 1, "#f4ebd2");
    r(96, 43, 78, 6, "#6e6150");
    drawResident(c, art, 70 + near * 28, 43, kiss ? "stand" : "walk", true, t); drawResident(c, art, 160 - near * 28, 43, kiss ? "stand" : "walk", false, t, 0, true);
    if (kiss) heart(c, 131, 16 + Math.round(Math.sin(t * 4)));
    c.globalCompositeOperation = "multiply"; r(96, 9, 78, 39, "#d8c6a2"); c.globalCompositeOperation = "source-over";
    c.globalAlpha = .25; r(96 + (Math.floor(t * 8) * 29) % 78, 9, 1, 39, CREAM); c.globalAlpha = 1;
    c.restore();
    // Light falls into the room from the screen.
    c.globalAlpha = .12 + (Math.floor(t * 8) % 2) * .02; for (let i = 0; i < 8; i++) r(94 - i * 4, 52 + i * 5, 82 + i * 8, 5, "#fff1c4"); c.globalAlpha = 1;
    // Cushions, a rug and a bowl in the middle.
    r(80, 82, 110, 5, "#8c5a5a"); r(84, 83, 102, 1, "#c98a72");
    r(152, 78, 34, 6, "#5e8a86"); r(154, 77, 30, 1, "#7fa79a");
    drawResident(c, art, 148, 79, "sit", false, t); drawResident(c, art, 178, 87, "sit", false, t, 0, true);
    guest(c, art, t, 62, 86);
    r(118, 72, 20, 11, P); for (let i = 0; i < 4; i++) r(120 + i * 4, 73, 4, 9, i % 2 ? CREAM : "#c9705f"); r(119, 70, 18, 3, "#f7e5b3"); r(122, 68, 11, 2, "#f7e5b3"); r(126, 67, 4, 1, CREAM);
    for (let i = 0; i < (p < 1.6 ? 9 : 1); i++) { const q = p < 1.6 ? p / 1.6 : (t * .5) % 1, x = (i * 7) % 9 - 4; if (q < .95) r(128 + x * q * 7, 68 - Math.sin(q * Math.PI) * (12 + (i * 5) % 14), 2, 2, i % 2 ? CREAM : "#f7e5b3"); }
  } },
  { title: "Is this the good bit?", draw(c, art, t, p) {
    // A tap sends one of them over to give the television a slap. The picture comes back, but never for long.
    const r = brush(c), up = p < 3.4, slap = p > .55 && p < 1.15, snow = p > .7 && p < 1.3, picture = p >= 1.3 && p < 2.6, shake = slap ? Math.floor(p * 16) % 2 : 0;
    home(c, art, { wall: "#b7c8ae", paper: "stripes", ink: "#c6d4bc", floor: "#d2bd9b", laid: "planks", line: "#b99f7b", plant: 226, windows: [{ x: 62, y: 9, w: 40, h: 22, across: 4, down: 1, view: "evening", frame: "#a94f43" }] });
    r(122, 10, 20, 24, "#83593b"); r(123, 11, 18, 22, CREAM); r(127, 15, 10, 10, "#e8893c"); r(125, 27, 14, 2, "#5e8a86");
    // The sofa, with room for three.
    r(54, 43, 100, 34, P); r(56, 45, 96, 30, "#5d83a6"); for (const x of [87, 119]) r(x, 46, 1, 22, "#42637f"); r(56, 45, 96, 2, "#8fb0c9");
    r(52, 68, 104, 14, P); r(54, 70, 100, 10, "#42637f"); r(54, 70, 100, 2, "#5d83a6"); r(58, 82, 4, 4, "#83593b"); r(146, 82, 4, 4, "#83593b");
    // The television, on a crate.
    r(170, 70, 44, 15, "#83593b"); r(171, 71, 42, 13, "#c99b67"); r(171, 77, 42, 1, "#83593b");
    const x = 170 + shake;
    for (let i = 0; i < 9; i++) { r(x + 21 - i, 34 - i, 1, 1, P); r(x + 22 + i, 34 - i, 1, 1, P); } r(x + 11, 24, 2, 2, P); r(x + 31, 24, 2, 2, P);
    r(x, 35, 44, 35, P); r(x + 2, 37, 40, 31, "#c98a72"); r(x + 4, 39, 30, 27, P); r(x + 37, 42, 3, 3, CREAM); r(x + 37, 48, 3, 3, CREAM); for (let i = 0; i < 4; i++) r(x + 36, 55 + i * 3, 5, 1, P);
    if (snow) for (let i = 0; i < 70; i++) r(x + 5 + (i * 11 + Math.floor(t * 20) * 7) % 28, 40 + (i * 7 + Math.floor(t * 20) * 5) % 25, 2, 1, ["#e6e2d6", "#8796a0", "#5e6c74"][i % 3]);
    else if (picture) { r(x + 5, 40, 28, 25, "#9cc9cd"); r(x + 5, 56, 28, 9, "#5e8a86"); r(x + 23, 43, 6, 6, GOLD); r(x + 12, 47, 2, 11, "#83593b"); r(x + 7, 45, 12, 2, "#6e9668"); r(x + 9, 43, 8, 2, "#85a677"); r(x + 7, 57, 14, 3, "#efe0b4"); }
    else {
      // The picture they've been watching all evening.
      ["#ece7da", "#e3c34a", "#5fb9c4", "#6aa85a", "#b86aa8", "#c9503f", "#3f5fa8"].forEach((colour, i) => { r(x + 5 + i * 4, 40, 4, 18, colour); });
      ["#3f5fa8", "#22292e", "#b86aa8", "#22292e", "#5fb9c4", "#22292e", "#ece7da"].forEach((colour, i) => { r(x + 5 + i * 4, 58, 4, 3, colour); }); r(x + 5, 61, 28, 4, "#22292e"); r(x + 9, 61, 6, 4, "#ece7da");
      const line = Math.floor(t * 7) % 34; if (line < 24) { c.globalAlpha = .25; r(x + 5, 40 + line, 28, 2, CREAM); c.globalAlpha = 1; }
    }
    // They can't look away, and cheer when something happens.
    const joy = (o: number) => picture ? Math.round(Math.abs(Math.sin((p * 2.6 + o) * Math.PI)) * 4) : 0;
    drawResident(c, art, 50, 70, "sit", true, t, joy(0)); drawResident(c, art, 80, 70, "sit", true, t, joy(.5), true);
    if (up) { const go = p < .5 ? p / .5 : p > 2.9 ? Math.max(0, (3.4 - p) / .5) : 1; dancer(c, art, 104 + go * 24, 78 + go * 8, true, shake, false, picture, false, []); } else drawResident(c, art, 110, 70, "sit", true, t);
    guest(c, art, t, 46, 87);
  } },
];
