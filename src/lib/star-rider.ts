type Pixels = CanvasRenderingContext2D;

const petrol = "#175756", gold = "#ecc466";

/** The star it rides on, `reach` pixels from the middle to a corner: one row of letters per row of pixels, in the colours of the little shooting star. */
function starRows(reach: number) {
  const side = reach * 2 + 1;
  const corners = Array.from({ length: 10 }, (_, index) => {
    const angle = index * Math.PI / 5 - Math.PI / 2, far = index % 2 ? reach * .52 : reach;
    return { x: reach + Math.cos(angle) * far, y: reach + Math.sin(angle) * far };
  });
  const inside = (x: number, y: number) => corners.reduce((odd, a, index) => {
    const b = corners[(index + 9) % 10];
    return (a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x ? !odd : odd;
  }, false);
  return Array.from({ length: side }, (_, y) => Array.from({ length: side }, (_, x) => {
    if (!inside(x, y)) return ".";
    if (![[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => inside(x + dx, y + dy))) return "p";
    // Light from the top left, shade along the lower right.
    if (!inside(x + 3, y + 3) || !inside(x + 1, y + 3)) return "o";
    return !inside(x - 3, y - 2) ? "i" : "y";
  }).join(""));
}
const stars = new Map<number, string[]>();
function star(reach: number) {
  const rows = stars.get(reach) ?? starRows(reach);
  stars.set(reach, rows);
  return rows;
}
const colours: Record<string, string> = { p: petrol, y: gold, i: "#fff0be", o: "#ce9e51" };

/** Half the width of each row of the glass, from the top. */
const glass = [4, 6, 7, 8, 9, 10, 10, 11, 11, 11, 11, 11, 11, 11, 10, 10, 9, 8, 7, 6, 4];
/** Counted from the top left corner of the sitting lion's 40 by 26 pixels, facing left. `star` is the middle of the star under it. */
export const rider = { helmet: { x: 10, y: 11 }, wand: { x: -12, y: 6 }, star: { x: 15, y: 31 }, reach: 21 };

let shadow: HTMLCanvasElement | undefined;
function shadowOf(lion: HTMLImageElement) {
  if (shadow) return shadow;
  shadow = document.createElement("canvas");
  shadow.width = 40; shadow.height = 26;
  const c = shadow.getContext("2d");
  if (c) {
    c.drawImage(lion, 0, 130, 40, 26, 0, 0, 40, 26);
    c.globalCompositeOperation = "source-in";
    c.fillStyle = "#a8702f";
    c.fillRect(0, 0, 40, 26);
  }
  return shadow;
}

/**
 * Our original sitting lion on a star, in a glass helmet and with a stick for a wand. `x` and `y` are the middle of the star.
 * `up` is how much of the lion has come out of the star, and `swing` moves the tip of the wand.
 */
export function drawStarRider(c: Pixels, lion: HTMLImageElement | undefined, x: number, y: number, reach: number, up: number, swing: number) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  // The original looks to the left. Here it faces the way it flies, to the right.
  c.translate(1, 0);
  c.scale(-1, 1);
  const r = (X: number, Y: number, w: number, h: number, colour: string) => { c.fillStyle = colour; c.fillRect(X, Y, w, h); };
  star(reach).forEach((row, j) => [...row].forEach((letter, i) => colours[letter] && r(i - reach, j - reach, 1, 1, colours[letter])));
  if (!lion || up <= 0) { c.restore(); return; }
  c.translate(-rider.star.x, -rider.star.y);
  if (up < 1) {
    c.beginPath();
    c.rect(-30, -30, 80, 53);
    c.clip();
    c.translate(0, Math.round((1 - up) * 24));
  }
  // Its shadow on the star, as the two are nearly the same gold.
  c.globalCompositeOperation = "source-atop";
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [1, 2]]) c.drawImage(shadowOf(lion), dx, dy);
  c.globalCompositeOperation = "source-over";
  c.drawImage(lion, 0, 130, 40, 26, 0, 0, 40, 26);
  // A glass bowl over the whole mane.
  const { helmet, wand } = rider, top = helmet.y - 10;
  glass.forEach((half, row) => {
    const next = Math.min(glass[row - 1] ?? 0, glass[row + 1] ?? 0), rim = Math.max(1, half - next);
    r(helmet.x - half, top + row, half * 2 + 1, 1, "rgba(214,240,244,.12)");
    r(helmet.x - half, top + row, row % 20 ? rim : half * 2 + 1, 1, petrol);
    r(helmet.x + half + 1 - rim, top + row, rim, 1, petrol);
  });
  r(4, 4, 3, 1, "#ffffff"); r(3, 5, 2, 1, "#ffffff"); r(2, 6, 1, 3, "#ffffff"); r(17, 15, 1, 2, "rgba(255,255,255,.7)");
  // The wand, from the paw to its sparkling tip.
  const from = { x: -2, y: 18 }, to = { x: wand.x + swing, y: wand.y + 3 };
  for (let step = 0; step <= 14; step++) {
    const X = Math.round(from.x + (to.x - from.x) * step / 14), Y = Math.round(from.y + (to.y - from.y) * step / 14);
    r(X, Y, 2, 2, petrol);
  }
  // The front leg that holds it, in the lion's own colours.
  r(-3, 16, 4, 1, "#9a4522"); r(-4, 17, 1, 3, "#9a4522"); r(1, 17, 9, 1, "#9a4522"); r(-3, 17, 4, 3, "#ffbb49"); r(1, 18, 9, 2, "#ffbb49");
  r(-3, 19, 4, 1, "#e89433"); r(1, 20, 9, 1, "#e89433"); r(-3, 20, 4, 1, "#9a4522"); r(1, 21, 8, 1, "#9a4522");
  c.restore();
}
