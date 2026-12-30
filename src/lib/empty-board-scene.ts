import { drawLion } from "./scene-objects";

export const EMPTY_BOARD_HEIGHT = 84;
export const EMPTY_BOARD_MIN_WIDTH = 136;

/** The golden pushpin of our noticeboard, as in public/icons/noticeboard-pushpin.png. */
const pin = [
  "..aaaaaa", ".aabbbcaa", ".abccccca", ".acccccda", "..acccda", "..abccca", ".aabccdaa", "aabcccccaa",
  "abcccccdda", "aaddddddaa", ".aaaaaaaa", "....aba", "....aba", "....aa", "....a",
];
const pinColours: Record<string, string> = { a: "#005253", b: "#f4dfa1", c: "#ffb528", d: "#b97624" };

/** A noticeboard with three empty places and the lion waiting beneath it. */
export function drawEmptyBoard(c: CanvasRenderingContext2D, lion: HTMLImageElement, width: number, time: number) {
  const left = Math.floor((width - 124) / 2);
  const fill = (x: number, y: number, w: number, h: number, colour: string) => { c.fillStyle = colour; c.fillRect(x, y, w, h); };
  fill(0, 0, width, EMPTY_BOARD_HEIGHT, "#f4e3ba");
  fill(0, 72, width, 12, "#d3b99a");
  fill(0, 71, width, 1, "#b99c82");
  for (let x = 12; x < width - 5; x += 34) fill(x, 77, 7, 1, "#b99c82");
  fill(left, 6, 124, 50, "#164b4b");
  fill(left + 2, 8, 120, 46, "#c28c57");
  fill(left + 5, 11, 114, 40, "#e8c993");
  for (let i = 0; i < 26; i++) fill(left + 7 + i * 37 % 110, 13 + i * 23 % 36, 1, 1, "#d5ae74");
  for (const x of [left + 14, left + 49, left + 84]) {
    for (let i = 0; i < 26; i += 4) { fill(x + i, 21, 2, 1, "#a9793f"); fill(x + i, 45, 2, 1, "#a9793f"); }
    for (let i = 0; i < 24; i += 4) { fill(x, 21 + i, 1, 2, "#a9793f"); fill(x + 26, 21 + i, 1, 2, "#a9793f"); }
    pin.forEach((row, y) => [...row].forEach((pixel, dx) => { if (pixel !== ".") fill(x + 8 + dx, 11 + y, 1, 1, pinColours[pixel]); }));
  }
  drawLion(c, lion, Math.floor(width / 2) - 20, 74, "sit", false, time);
}
