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
  room: "/brand/whos-home/room.png",
  warm: "/brand/whos-home/room-warm.png",
  dusk: "/brand/whos-home/room-dusk.png",
  pink: "/brand/whos-home/room-pink.png",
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
    // The sitting lion, lowered so it lies on its belly, breathing slowly. Only the eye is closed.
    const low = 3 + (Math.sin(t * 1.6) > .2 ? 1 : 0);
    c.beginPath(); c.rect(0, -10, 40, 33); c.clip();
    // Every seven seconds the tail flicks twice, a pose from the sprite sheet, and one eye opens for a moment.
    const dream = (t + 4) % 7, flick = dream > 5 && dream < 5.9 && Math.floor(dream * 5) % 2 === 0;
    c.drawImage(art.lion, flick ? 80 : 0, flick ? 156 : 130, 40, 26, 0, low, 40, 26);
    if (dream < 5.9) {
      c.fillStyle = "#ffbb49"; c.fillRect(7, 10 + low, 1, 1);
      c.fillStyle = "#71391f"; c.fillRect(6, 11 + low, 3, 1);
    }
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
  x = Math.round(x);
  c.fillStyle = "rgba(90,60,35,.32)"; c.fillRect(x + (right ? 18 : 6), ground, 16, 2);
  c.save();
  c.translate(right ? x + 40 : x, ground - lift - 30);
  if (right) c.scale(-1, 1);
  const r = brush(c), sheet = she ? art.lioness : art.lion;
  c.drawImage(sheet, 25, 7, 12, 7, 18, 16, 12, 7);
  if (up) sprite(c, 16, 3, ARM_UP, upright);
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
export const ROOMS = {
  aerobics: { title: "And stretch! And jump!", draw(c, art, t, p) {
    const r = brush(c), fast = p < 3 ? 2 : 1, beat = t * 2.4 * fast, step = Math.floor(beat) % 8, jump = step % 2 ? 1 : 0;
    c.drawImage(art.pink, 0, 0);
    // The television on its stand, with a video recorder below.
    r(108, 63, 54, 16, P); r(110, 65, 50, 12, "#a5764f"); r(116, 67, 30, 7, "#2b3a40"); r(119, 69, 14, 2, "#6d7b83"); r(138, 69, 5, 2, "#8fe0a0"); r(112, 79, 4, 4, P); r(154, 79, 4, 4, P);
    r(125, 10, 1, 8, P); r(121, 7, 4, 3, P); r(145, 9, 1, 9, P); r(146, 6, 4, 3, P);
    r(106, 17, 58, 46, P); r(108, 19, 54, 42, "#e6dcc6"); r(110, 21, 42, 38, P); r(155, 24, 4, 4, "#c9705f"); r(155, 32, 4, 4, P); for (let i = 0; i < 5; i++) r(154, 42 + i * 3, 6, 1, P);
    // The show: a studio in loud colours and a teacher who never gets tired.
    r(112, 23, 38, 34, "#7d6bb5"); r(112, 48, 38, 9, "#58c2bd"); r(115, 27, 6, 6, GOLD); r(141, 25, 7, 3, "#f08fb0"); r(139, 30, 7, 3, "#f08fb0"); r(114, 42, 4, 4, "#58c2bd");
    const y = 28 - jump * 2, skin = "#c98a62", hair = "#5a3524", suit = "#f45f9c", warm = "#ffd84a";
    r(128, y, 7, 6, hair); r(127, y + 1, 1, 4, hair); r(135, y + 1, 1, 4, hair); r(129, y + 2, 5, 4, skin); r(128, y + 1, 7, 1, "#5ff0e0");
    r(129, y + 7, 5, 8, suit); r(130, y + 6, 3, 1, skin); r(128, y + 14, 7, 2, suit);
    if (step < 4) { // Star jumps.
      if (jump) { for (let i = 0; i < 5; i++) { r(127 - i, y + 7 - i, 2, 2, skin); r(134 + i, y + 7 - i, 2, 2, skin); r(128 - i, y + 16 + i * 2, 2, 2, i > 2 ? warm : skin); r(133 + i, y + 16 + i * 2, 2, 2, i > 2 ? warm : skin); } }
      else { r(126, y + 8, 2, 8, skin); r(135, y + 8, 2, 8, skin); r(129, y + 16, 2, 10, skin); r(132, y + 16, 2, 10, skin); r(129, y + 21, 2, 4, warm); r(132, y + 21, 2, 4, warm); }
    } else { // Reach to one side, then the other.
      const d = jump ? 1 : -1, a = d > 0 ? 134 : 127;
      for (let i = 0; i < 6; i++) r(a + i * d, y + 8 - i, 2, 2, skin);
      r(d > 0 ? 126 : 135, y + 8, 2, 5, skin); r(d > 0 ? 125 : 136, y + 12, 3, 2, skin);
      r(127, y + 16, 2, 10 + jump * 2, skin); r(134, y + 16, 2, 10 + jump * 2, skin); r(127, y + 21, 2, 4, warm); r(134, y + 21, 2, 4, warm);
    }
    const line = Math.floor(t * 9) % 34; c.globalAlpha = .18; r(112, 23 + line, 38, 2, CREAM); c.globalAlpha = 1;
    // Two mats, and everybody joins in, in headbands.
    r(56, 80, 48, 6, "#58a9a4"); r(56, 85, 48, 1, "#3f8783"); r(166, 80, 48, 6, "#8c7aa0"); r(166, 85, 48, 1, "#6d5c82");
    const there = t > 1.35, hop = Math.round(Math.abs(Math.sin(beat * Math.PI / 2)) * 7), away = step > 5;
    drawResident(c, art, 170, FLOOR + 1, "stand", away, t, hop); headband(c, 170, FLOOR + 1 - hop, away, "#f45f9c");
    if (there) { drawResident(c, art, 60, FLOOR + 1, "stand", !away, t, hop); headband(c, 60, FLOOR + 1 - hop, !away, "#2fb9b0"); }
    else guest(c, art, t, 60, FLOOR + 1);
  } },
  cat: { title: "Shh, the cat's asleep.", draw(c, art, t, p) {
    const awake = p < 2.2;
    c.drawImage(art.sofa, 0, 0);
    cat(c, 112, 38, awake);
    if (awake) heart(c, 132, 30 - Math.min(14, p * 9)); else drawZeds(c, 121, 30, t);
    guest(c, art, t, 58, 85);
  } },
  record: { title: "Oh, I love this song.", draw(c, art, t, p) {
    // A tap lifts the needle: everyone sits down until the song goes on.
    const r = brush(c), stopped = p < 1.8, beat = t * 3.2, music = !stopped;
    c.drawImage(art.warm, 0, 0);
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
} satisfies Record<string, Room>;

/* The golden door, one scene for each day of the week, Sunday first. */
export const DAYS: (Room & { day: string })[] = [
  { day: "Sunday", title: "Gone to the lake!", draw(c, art, t, p) {
    const r = brush(c), s = p < 1.5 ? 3 : 1;
    c.drawImage(art.room, 0, 0);
    // A note on the wall and a goldfish minding the house.
    const flap = p < .8 ? 1 : 0;
    r(98, 16, 34, 26, "#c9b591"); r(97, 15, 34, 26, CREAM); r(112, 13, 4, 4, "#c9705f");
    r(102, 22, 22, 1, P); r(102, 26, 17, 1, P); r(102, 30, 20, 1, P); r(112, 34 + flap, 12, 1, "#5e8a86"); r(110, 36 + flap, 16, 1, "#5e8a86");
    r(140, 57, 42, 3, "#a5764f"); r(140, 60, 42, 1, "#83593b"); r(144, 60, 3, 22, "#a5764f"); r(175, 60, 3, 22, "#a5764f");
    r(149, 34, 24, 23, "#7fa8ab"); r(147, 38, 28, 15, "#7fa8ab"); r(150, 36, 22, 20, "#d5e8e6"); r(148, 39, 26, 13, "#d5e8e6"); r(149, 41, 24, 11, "#9cc9cd"); r(151, 52, 20, 3, "#9cc9cd"); r(152, 54, 18, 2, "#d8b77c");
    r(166, 46, 1, 8, "#6e9668"); r(168, 48, 1, 6, "#85a677");
    const w = (t * s * .16) % 2, x = 151 + (w < 1 ? w : 2 - w) * 13, y = 46 + Math.round(Math.sin(t * 2)), f = "#e8893c";
    r(x + 1, y, 5, 3, f); r(w < 1 ? x - 1 : x + 6, y - 1, 2, 5, "#f0a868"); r(w < 1 ? x + 5 : x + 1, y, 1, 1, P);
    for (let i = 0; i < 2; i++) { const q = (t * .5 * s + i * .5) % 1; r(160 + i * 4, 50 - q * 9, 1, 1, CREAM); }
    guest(c, art, t, 74);
  } },
  { day: "Monday", title: "It's watering day.", draw(c, art, t, p) {
    const r = brush(c), pour = t > .8, grow = p < 2 ? 3 : 0;
    c.drawImage(art.room, 0, 0);
    r(108, 27, 70, 2, "#a5764f"); r(108, 29, 70, 1, "#83593b");
    // Hanging and standing plants everywhere.
    for (const [x, f] of [[114, "#6e9668"], [134, "#85a677"], [158, "#5f8a6a"]] as const) {
      r(x, 21, 10, 6, "#b56f4c"); r(x - 1, 20, 12, 2, "#cf9664"); r(x - 2, 14 - (grow && 2), 6, 6 + (grow && 2), f); r(x + 4, 11 - grow, 6, 9 + grow, f); r(x + 9, 16, 4, 14 + grow, f); r(x - 3, 18, 3, 8 + grow, f);
    }
    drawPlant(c, art, 106, 50 - grow); drawPlant(c, art, 128, 54);
    // The can in the lion's mouth.
    drawResident(c, art, 172, FLOOR, "stand", false, t);
    r(159, 64, 14, 10, P); r(160, 65, 12, 8, "#7fa79a"); r(161, 66, 3, 6, "#a8ccc2"); r(154, 63, 5, 2, P); r(152, 61, 3, 4, P); r(171, 61, 2, 4, P); r(166, 60, 6, 2, P);
    if (pour) for (let i = 0; i < 6; i++) { const q = (t * 1.7 + i / 6) % 1; r(151 - q * 6 - i % 2, 65 + q * q * 12, 1, 2, "#6fa9b8"); }
    guest(c, art, t, 62);
  } },
  { day: "Tuesday", title: "Nearly online…", draw(c, art, t, p) {
    const r = brush(c), q = (t % 9) / 7, on = t % 9 > 7 || p < 2;
    c.drawImage(art.desk, 0, 0);
    // A bigger look at the screen, dialling in.
    r(140, 8, 52, 34, P); r(142, 10, 48, 30, "#d9d4b8"); r(145, 13, 42, 22, "#1e5553"); r(182, 37, 4, 1, on ? "#e8893c" : "#7fa79a"); r(158, 42, 16, 4, P);
    if (on) { r(160, 17, 3, 3, GOLD); r(170, 17, 3, 3, GOLD); r(158, 25, 2, 2, GOLD); r(160, 27, 13, 2, GOLD); r(173, 25, 2, 2, GOLD); }
    else { r(149, 17, 34, 7, "#a8ccc2"); r(150, 18, 32, 5, "#1e5553"); for (let i = 0; i < Math.floor(q * 8); i++) r(151 + i * 4, 19, 3, 3, GOLD); for (let i = 0; i < 1 + Math.floor(t * 2) % 4; i++) r(158 + i * 5, 28, 2, 2, "#a8ccc2"); }
    guest(c, art, t, 78);
  } },
  { day: "Wednesday", title: "Something smells good.", draw(c, art, t, p) {
    const r = brush(c);
    c.drawImage(art.room, 0, 0);
    // Shelf with cups and a row of pans.
    r(112, 25, 52, 2, "#a5764f"); r(112, 27, 52, 1, "#83593b");
    for (const [x, f] of [[116, "#c98a72"], [126, "#f3d996"], [136, "#7fa79a"]] as const) { r(x, 18, 6, 7, f); r(x + 6, 20, 2, 3, f); }
    r(148, 14, 5, 11, "#e8d3b0"); r(149, 12, 3, 2, "#a5764f"); r(156, 17, 5, 8, "#8fae84");
    // Stove.
    r(116, 48, 40, 33, P); r(118, 50, 36, 29, "#e9dcc2"); r(118, 50, 36, 5, "#c9b591");
    for (let i = 0; i < 4; i++) r(122 + i * 8, 52, 3, 2, P);
    r(123, 60, 26, 15, P); r(125, 62, 22, 11, "#7a5338"); r(125, 69, 22, 4, "#c9803f"); r(127, 71, 18, 2, GOLD);
    // Pot. The lid rattles, and jumps when tapped.
    const lid = p < .9 ? Math.sin(Math.PI * p / .9) * 13 : Math.sin(t * 9) > .55 ? 1 : 0;
    r(124, 36, 24, 12, P); r(126, 37, 20, 10, "#b8604a"); r(127, 38, 3, 8, "#d3826a"); r(121, 39, 3, 3, P); r(148, 39, 3, 3, P);
    r(123, 34 - lid, 26, 3, P); r(125, 34 - lid, 22, 1, "#d3826a"); r(134, 31 - lid, 4, 3, P);
    for (let i = 0; i < (p < 1.4 ? 7 : 4); i++) { const q = (t * .45 + i * .27) % 1; c.globalAlpha = .75 * (1 - q); r(127 + (i * 7) % 18 + Math.round(Math.sin(q * 7 + i) * 2), 31 - q * 27, 4 - (q > .6 ? 2 : 0), 3, CREAM); } c.globalAlpha = 1;
    // The cook, a lion like everyone else.
    drawResident(c, art, 160, FLOOR, "stand", false, t);
    guest(c, art, t, 68);
  } },
  { day: "Thursday", title: "Just moved in.", draw(c, art, t, p) {
    const r = brush(c), up = p < 2.4 ? Math.min(7, p * 24) : Math.sin(t * .9) > .75 ? 3 : 0;
    c.drawImage(art.room, 0, 0);
    const carton = (x: number, y: number, w: number, h: number) => { r(x, y, w, h, "#8a623f"); r(x + 1, y + 1, w - 2, h - 2, "#c99b67"); r(x + 1, y + 1, w - 2, 3, "#ddb583"); r(x + w / 2 - 2, y + 1, 4, h - 2, "#eed3a4"); };
    carton(126, 38, 22, 17);
    // Somebody has already found the best box.
    c.save(); c.beginPath(); c.rect(100, 0, 60, 38); c.clip(); sprite(c, 130, 39 - up, CAT.slice(0, 6).map(row => row.slice(0, 11)), catColours); if (up > 2) { r(134, 43 - up, 2, 1, GOLD); r(137, 43 - up, 2, 1, GOLD); } c.restore();
    carton(110, 55, 26, 25); carton(137, 55, 24, 25);
    r(116, 66, 6, 5, "#8a623f"); r(118, 63, 2, 3, "#8a623f");
    drawResident(c, art, 166, FLOOR, "sit", false, t); drawKey(c, 156, FLOOR - 13);
    guest(c, art, t, 66);
  } },
  { day: "Friday", title: "Shoes off, music up!", draw(c, art, t, p) {
    const r = brush(c), fast = p < 3 ? 1.8 : 1, b = Math.floor(t * 3.2 * fast);
    c.drawImage(art.room, 0, 0); c.fillStyle = "rgba(48,38,84,.62)"; c.fillRect(0, 0, 270, 90);
    // Mirror ball and its lights.
    const colours = [GOLD, "#e49a8c", "#a8ccc2", "#b8a6d9"];
    for (let i = 0; i < 26; i++) { const x = (i * 37 + t * 14 * fast) % 270, y = (i * 23) % 84; r(x, y, 3, 2, colours[(i + b) % 4]); }
    r(134, 0, 1, 7, CREAM); r(129, 7, 11, 15, "#c4cfd6"); r(127, 9, 15, 11, "#c4cfd6");
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) if ((x + y + b) % 3 === 0) r(128 + x * 3, 8 + y * 3, 2, 2, (x + b) % 2 ? CREAM : "#7e8f9b");
    [[64, 0], [114, 1], [164, 0]].forEach(([x, o], i) => { const k = b + o; if (i || t > 1.1) drawResident(c, art, x, FLOOR + (i === 1 ? -5 : 2) - (k % 2 ? 3 : 0), "stand", Math.floor(k / 4) % 2 === 0, t); else guest(c, art, t * 1.1, 64, FLOOR + 2); });
    // The shoes, neatly by the wall.
    for (let i = 0; i < 3; i++) { r(188 + i * 11, 63, 4, 3, colours[i]); r(193 + i * 11, 63, 4, 3, colours[i]); }
  } },
  { day: "Saturday", title: "First to eleven wins.", draw(c, art, t, p) {
    const r = brush(c);
    c.drawImage(art.dusk, 0, 0);
    // An old television with a game everyone knows.
    r(150, 62, 54, 16, P); r(152, 64, 50, 10, "#a5764f"); r(154, 78, 4, 4, P); r(196, 78, 4, 4, P);
    r(166, 14, 1, 11, P); r(162, 11, 4, 3, P); r(178, 12, 1, 13, P); r(179, 10, 4, 2, P);
    r(150, 24, 54, 38, P); r(152, 26, 50, 34, "#c98a72"); r(155, 29, 37, 28, P); r(157, 31, 33, 24, "#17302f"); r(195, 32, 4, 4, CREAM); r(195, 40, 4, 4, CREAM); for (let i = 0; i < 4; i++) r(194, 48 + i * 2, 6, 1, P);
    for (let i = 0; i < 6; i++) r(173, 32 + i * 4, 1, 2, "#7fa79a");
    const s = p < 2 ? 2.6 : 1.1, tri = (v: number) => Math.abs((v % 2) - 1), bx = 160 + tri(t * s) * 25, by = 33 + tri(t * s * .73 + .3) * 18;
    r(bx, by, 2, 2, GOLD); r(158, Math.max(32, Math.min(47, by - 3)), 1, 7, CREAM); r(188, Math.max(32, Math.min(47, by - 3)), 1, 7, CREAM);
    drawResident(c, art, 104, 78, "sit", true, t); guest(c, art, t, 60, 86);
  } },
];
