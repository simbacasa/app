import { drawHouse, drawKey, drawLetter, drawLion, type LionPose } from "./scene-objects";

/** The walk on the homepage: Berlin, the savanna, a street and the house with the door. All numbers are drawn pixels. */
export const STORY_SCENE_HEIGHT = 82;
/** The drawings are 90 high. The strip leaves out the top of the sky. */
const SKY = 90 - STORY_SCENE_HEIGHT;
/** Where the lion stops at the door. */
export const STORY_DOOR = 2070;
/** Between which places the lion walks while a chapter is on the screen. Berlin and the pride pass by during the first. */
export const STORY_ROUTE = { home: [60, 850], people: [1190, 1425], fair: [1660, 1700], door: [STORY_DOOR, STORY_DOOR] } as const;

/** On an invitation the lion stands still at every stop and only walks between two of them, always about the same short way. */
export const GUEST_START = 95;
export const STORY_STOPS = { home: 300, peek: 515, people: 745, fair: 940, door: 1140 } as const;

export const STORY_SOURCES = {
  lion: "/brand/publishing/lion-sprites.png",
  lioness: "/brand/story/lioness-sprites.png",
  berlin: "/brand/story/berlin.png",
  street: "/brand/story/street.png",
};
export type StoryArt = Record<keyof typeof STORY_SOURCES, HTMLImageElement>;
export type StoryMoment = {
  /** Where the lion is, and whether it walks there. */
  x: number; moving: boolean; right: boolean;
  /** The legs follow the ground covered, so the paws don't slide. */
  stride: number;
  /** Seconds since the lion last moved, and since it reached the door. */
  rest: number; there: number;
  time: number;
  /** An invited guest is given the letter in Berlin, walks the shorter way and is given the key at the door. Everyone else is given a letter there. */
  invited?: boolean;
  /** On the homepage: the same shorter way, but without the friend in Berlin, and the lion at the house gives a letter. */
  visitor?: boolean;
  /** Seconds since an invited guest's lion reached its first place. */
  hello?: number;
  /** At the end of the About page: seconds since the lion with the key set off for the house, where another one waits. */
  homecoming?: number;
};

/** The key is handed over, the windows are lit and both lions sit. */
export const HOMECOMING_DONE = 5;
/** From then on one lion or the other flicks its tail now and then. */
const FLICK_EVERY = 5, FLICK = 1.5;

const FEET = 80;
type Sky = [number, string, string];
/** Where everything stands. The pride: where each one sits, how far behind the lion it follows, where it stays, and whether it is a lioness. */
type World = { berlinEnd: number; sea: number; seaEnd: number; trees: number[]; street: number; homes: number[]; friend: number; board: number; house: number; dusk: [number, number]; skies: Sky[]; pride: [number, number, number, boolean][] };
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

/** The day passes on the way: morning in Berlin, golden savanna, afternoon, then dusk at the house. */
const daytimes = (...[morning, gold, goldEnd, noon, noonEnd, dusk]: number[]): Sky[] => [[-99, "#b2d8d1", "#d0dfc8"], [morning, "#b2d8d1", "#d0dfc8"], [gold, "#f1dfab", "#f6e8cd"], [goldEnd, "#f1dfab", "#f6e8cd"], [noon, "#b1c8cc", "#d5c9b0"], [noonEnd, "#b1c8cc", "#d5c9b0"], [dusk, "#afa0b9", "#e9bca6"], [9999, "#afa0b9", "#e9bca6"]];

const HOMEPAGE: World = {
  berlinEnd: 270, sea: 440, seaEnd: 980, trees: [390, 560, 840], street: 1000, homes: [1130, 1216], friend: 1480, board: 1716, house: 2066,
  dusk: [1600, 380], skies: daytimes(330, 560, 900, 1120, 1560, 1960),
  pride: [[610, 46, 905, true], [664, 92, 850, false], [718, 138, 795, true]],
};
/** The same places closer together. The pride stays where it rests and watches the lion pass. */
const INVITATION: World = {
  berlinEnd: 270, sea: 315, seaEnd: 545, trees: [345, 508], street: 555, homes: [648, 734], friend: 800, board: 992, house: 1136,
  dusk: [900, 220], skies: daytimes(120, 280, 420, 560, 880, 1080),
  pride: [[355, 0, 355, true], [407, 0, 407, false], [459, 0, 459, true]],
};

const trunk = [[76,30],[80,30],[80,66],[77,66],[77,68],[73,68],[73,64],[75,64],[75,44],[70,39],[65,35],[65,32],[68,32],[68,35],[76,40]];
const branch = [[78,47],[81,40],[88,35],[91,35],[91,31],[94,31],[94,36],[88,40],[83,45],[81,52],[80,63],[78,63]];
const crown = [[47,29],[51,29],[51,25],[57,25],[57,22],[68,22],[68,19],[83,19],[83,17],[99,17],[99,21],[110,21],[110,24],[117,24],[117,29],[112,29],[112,32],[95,32],[95,34],[77,34],[77,32],[61,32],[61,34],[51,34],[51,32],[47,32]];
const light = [[51,27],[58,27],[58,24],[72,24],[72,21],[84,21],[84,19],[97,19],[97,23],[108,23],[108,26],[113,26],[113,28],[98,28],[98,26],[85,26],[85,28],[65,28],[65,30],[51,30]];

/** Draws `view` drawn pixels, each `zoom` screen pixels wide. */
export function drawStoryScene(c: CanvasRenderingContext2D, art: StoryArt, view: number, zoom: number, moment: StoryMoment) {
  const { x: lionX, moving, right, stride, rest, there, time: t, invited = false, visitor = false, hello = 0, homecoming } = moment;
  const short = invited || visitor || homecoming !== undefined, W = short ? INVITATION : HOMEPAGE, { skies, pride } = W;
  // The world slides by whole screen pixels, not whole drawn pixels, so it glides while the art stays crisp.
  const snap = (v: number) => Math.round(v * zoom) / zoom;
  const camEnd = W.house + 105 - Math.round(view * .64);
  const cam = snap(clamp(lionX - view * .36, 0, camEnd));
  const box = (x: number, y: number, w: number, h: number, f: string) => { c.fillStyle = f; c.fillRect(snap(x), snap(y), w, h); };
  const poly = (pts: number[][], f: string, dx: number, dy: number) => { c.fillStyle = f; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy)); c.closePath(); c.fill(); };
  const leo = (x: number, feet: number, pose: LionPose, facingRight: boolean, time: number, she = false) => drawLion(c, she ? art.lioness : art.lion, snap(x - cam), feet, pose, facingRight, time);

  function sky(at: number) {
    let i = 0; while (skies[i + 1][0] < at) i++;
    const p = Math.round(clamp((at - skies[i][0]) / (skies[i + 1][0] - skies[i][0])) * 10) / 10;
    const [a, b] = ([1, 2] as const).map(n => { const f = hex(skies[i][n]), t = hex(skies[i + 1][n]); return f.map((v, j) => mix(v, t[j], p)); });
    for (let y = 0; y < 66; y += 6) box(0, y, view, 6, `rgb(${a.map((v, j) => Math.round(mix(v, b[j], y / 60)))})`);
  }
  /* Two grounds meet in a scatter of pixels. */
  function meet(x: number, y0: number, y1: number, colour: string) {
    for (let y = y0; y < y1; y += 2) for (let dx = 0; dx < 28; dx += 2) if (((dx * 7 + y * 13) % 29) < dx) box(x + dx - cam, y, 2, 2, colour);
  }
  function acacia(x: number) {
    const dx = snap(x - 78 - cam); if (dx > view || dx < -130) return;
    box(dx + 63, 72, 31, 2, "#b99862");
    poly(trunk, "#745d43", dx, 4); poly(branch, "#745d43", dx, 4); box(dx + 77, 46, 1, 18, "#ae8858");
    poly(crown, "#657950", dx, 4); poly(light, "#8f9b5b", dx, 4); box(dx + 62, 27, 10, 1, "#b4b278"); box(dx + 86, 25, 9, 1, "#b4b278");
  }
  function savanna() {
    const l = W.berlinEnd - cam, r = W.street - cam;
    box(l, 66, r - l, 24, "#d8b77c");
    box(l, 64, r - l, 2, "#e5c88c");
    // Far meadow, then the sea with a stepped shore.
    box(l, 61, W.sea + 30 - W.berlinEnd, 4, "#a1af83");
    for (let s = 0; s < 4; s++) box(W.sea + s * 8 - cam, 63 - s * 4, W.seaEnd - W.sea - s * 20, 4, ["#9cc5cb", "#9cc5cb", "#a8cdd0", "#b7d7d4"][s]);
    for (let i = 0; i < 26; i++) box(W.sea + 36 + (i * 47) % (W.seaEnd - W.sea - 110) - cam, 53 + (i * 5) % 12, 5 + i % 9, 1, "#d7e6dc");
    for (let i = 0; i < (W.street - W.berlinEnd - 50) / 17; i++) { const x = W.berlinEnd + 40 + i * 17 - cam, y = 70 + (i * 7) % 18; box(x, y, 5, 1, "#b38b51"); if (i % 2) { box(x + 2, y - 2, 1, 2, "#b38b51"); box(x + 4, y - 1, 1, 1, "#d0a363"); } }
    W.trees.forEach(acacia);
  }
  function board(x: number, on: boolean) {
    const r = (a: number, b: number, w: number, h: number, f: string) => box(x - cam + a - 218, b + 4, w, h, f), teal = "#064d4c";
    r(226, 38, 5, 36, teal); r(269, 38, 5, 36, teal); r(218, 24, 62, 40, teal); r(220, 26, 58, 36, "#d0a578"); r(222, 28, 54, 32, "#e7c3a8"); r(222, 28, 54, 2, "#f3d9b8"); r(222, 58, 54, 2, "#be9b75");
    if (!on) return;
    r(238, 35, 24, 21, "#53786a"); r(237, 34, 24, 21, "#faf5e8"); r(238, 35, 22, 19, "#d5e5e9"); r(239, 36, 20, 17, "#faf5e8");
    drawKey(c, snap(x - cam + 24), 45); r(247, 30, 5, 5, "#f5b940");
  }
  function bubble(x: number, y: number, heart: boolean) {
    const w = 24, h = 17, X = snap(x - cam), p = "#285451", f = "#faf5e8", tip = X + w - 8;
    box(X + 1, y, w - 2, h, p); box(X, y + 1, w, h - 2, p); box(X + 1, y + 1, w - 2, h - 2, f); box(tip, y + h - 1, 4, 1, f);
    for (let i = 0; i < 3; i++) box(tip + 1 + i, y + h + i, 4 - i, 1, p);
    if (heart) for (const [dx, dy, l] of [[1, 0, 2], [4, 0, 2], [0, 1, 7], [0, 2, 7], [1, 3, 5], [2, 4, 3], [3, 5, 1]]) box(X + 9 + dx, y + 5 + dy, l, 1, "#d59b45");
    else for (let d = 0; d < 3; d++) box(X + 5 + d * 5, y + 7, 3, 3, p);
  }
  function houseAt() {
    const l = snap(W.house - cam), near = lionX > W.house - 170, open = there > .3;
    c.save(); c.translate(0, 2);
    if (homecoming !== undefined) drawHouse(c, l, { door: homecoming >= 3.9, leftWindow: homecoming >= 3.9, rightWindow: homecoming >= 4.2 });
    else drawHouse(c, l, { door: near, leftWindow: lionX > W.house - 120, rightWindow: lionX > W.house - 70 });
    if (open) { box(l + 99, 51, 8, 21, "#f3c269"); box(l + 100, 53, 6, 19, "#f7e5b3"); }
    c.restore();
  }

  c.setTransform(zoom, 0, 0, zoom, 0, -SKY * zoom);
  c.imageSmoothingEnabled = false;
  const at = short ? lionX : cam + view / 2;
  sky(at);
  // The sun goes down as you walk.
  const day = clamp(cam / camEnd), sx = Math.round(view * .72), sy = Math.round(12 + day * day * 40);
  for (const [i, w] of [[0, 6], [1, 10], [2, 12], [3, 14], [4, 14], [5, 14], [6, 14], [7, 12], [8, 10], [9, 6]]) box(sx - w / 2, sy + i, w, 1, day > .8 ? "#f0a868" : "#fbe3a0");
  savanna();
  if (cam < W.berlinEnd) c.drawImage(art.berlin, -cam, 0);
  meet(W.berlinEnd - 28, 73, 90, "#d8b77c"); meet(W.berlinEnd - 28, 66, 73, "#a1af83"); box(W.berlinEnd - cam, 66, 60, 7, "#a1af83"); meet(W.berlinEnd + 32, 66, 73, "#d8b77c");
  // Homes from many of the globe's cities, a little paler than on their cards.
  for (let x = W.street; x < cam + view; x += art.street.width) if (x + art.street.width > cam) c.drawImage(art.street, x - cam, 0);
  meet(W.street - 28, 66, 90, "#d9d4b8");
  const dusk = Math.round(clamp((at - W.dusk[0]) / W.dusk[1]) * 6) / 6;
  if (dusk) { c.globalCompositeOperation = "multiply"; box(0, 0, view, 90, `rgba(205,175,190,${dusk * .35})`); c.globalCompositeOperation = "source-over"; }

  // Home to home: the lights go on as the lion passes.
  W.homes.forEach(x => { const near = lionX > x - 60; c.save(); c.translate(0, 1); drawHouse(c, snap(x - 73 - cam), { door: near, leftWindow: near, rightWindow: lionX > x - 35 }); c.restore(); });
  // People to people: a friend on the way.
  const met = lionX > W.friend - 72;
  if (homecoming === undefined) leo(W.friend, FEET - 1, "sit", lionX > W.friend + 6, t);
  if (lionX > W.friend - 150 && lionX < W.friend + 40) bubble(W.friend - 20, 31, met);
  board(W.board, lionX + (short ? 60 : 40) > W.board);
  houseAt();

  // The pride walks along for a while, then stays in the savanna and watches the lion go on.
  pride.forEach(([home, gap, stay, she], i) => {
    // On a wide screen they wait out of sight and come to meet the lion.
    const away = short ? 0 : Math.max(0, view + 30 - pride[0][0]) * clamp((500 - lionX) / 250);
    const x = clamp(lionX - gap, home, stay) + away, walks = moving && (x > home && x < stay || away > 0 && lionX > 250);
    if (away) { leo(x, 76, walks ? "walk" : "sit", !right && walks, walks ? stride + i * .13 : t + i * .3, she); return; }
    leo(x, x > home ? FEET - 1 : 76, walks ? "walk" : "sit", x > home ? (x < stay ? right : true) : lionX > home, walks ? stride + i * .13 : t + i * .3, she);
  });

  if (homecoming !== undefined) {
    // One lion waits at the house. The other comes along the street with the key, on wide screens from the noticeboard.
    const now = homecoming, hostX = W.house + 53, from = Math.max(cam - 40, lionX - 210), walk = clamp((now - .3) / 2.5), give = clamp((now - 3) / .6);
    const x = mix(from, lionX, walk), walks = walk > 0 && walk < 1;
    const comer: LionPose = walks ? "walk" : now < 4.4 ? "stand" : "sit", host: LionPose = now > 2.6 && now < 4.4 ? "stand" : "sit";
    // The sitting lions only move for a tail flick, first the one, then the other.
    const turn = Math.floor((now - HOMECOMING_DONE) / FLICK_EVERY), since = (now - HOMECOMING_DONE) % FLICK_EVERY - (FLICK_EVERY - FLICK);
    const flick = (which: number) => now > HOMECOMING_DONE && since > 0 && turn % 2 === which ? since : 0;
    leo(hostX, FEET, host, false, flick(0));
    leo(x, FEET, comer, true, walks ? now : flick(1));
    const height = (p: LionPose) => p === "sit" ? 13 : 15;
    drawKey(c, snap(mix(x + 35, hostX - 10, give) - cam), FEET - height(give < 1 ? comer : host) + (walks ? Math.floor(now * 5) % 2 : 0));
    return;
  }

  let pose: LionPose = moving ? "walk" : rest > .5 ? "sit" : "stand";
  if (there) {
    const out = clamp((there - .5) / 1.1), give = clamp((there - 2) / .6), hostX = W.house + mix(82, 53, out);
    if (there > .5) leo(hostX, FEET, out < 1 ? "walk" : there < 3 ? "stand" : "sit", false, t);
    pose = there < 3 ? "stand" : "sit";
    leo(lionX, FEET, pose, true, t);
    if (there > .5) {
      const y = FEET - (there < 3 ? 15 : 13);
      // The key goes from mouth to mouth as in the "Mark as rented" window.
      if (invited) drawKey(c, snap(mix(hostX - 10, lionX + 35, give) - cam), y);
      else drawLetter(c, mix(hostX - 8, lionX + 33, give) - cam, y - Math.sin(Math.PI * give) * 6);
    }
    return;
  }
  if (invited) {
    // A friend in Berlin gives the letter. Whoever walks on right away takes it along, and it goes behind the mane.
    const gone = lionX - GUEST_START, given = Math.max(clamp((hello - .6) / .6), clamp(gone / 8)), away = clamp((gone - 8) / 30);
    const friendX = GUEST_START + 49, up = hello < 1.9 && gone < 8, low = up ? 15 : 13;
    leo(friendX, FEET, up ? "stand" : "sit", gone > 60, t);
    if (up && hello > 0) pose = "stand";
    const letter = () => drawLetter(c, mix(friendX - 8, lionX + 33 - 19 * away, given) - cam, FEET - (moving ? 15 - 2 * away : low) - Math.sin(Math.PI * given) * 6);
    if (away > 0 && away < 1) letter();
    leo(lionX, FEET, pose, right, pose === "walk" ? stride : t);
    if (!away) letter();
    return;
  }
  if (lionX > -40) leo(lionX, FEET, pose, right, pose === "walk" ? stride : t);
}
