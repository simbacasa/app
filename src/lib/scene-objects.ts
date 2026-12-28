/** The house, the letter and the key from the lion scenes. Every scene uses these same drawings. */
const petrol = "#164b4b", gold = "#f3c269", roof = "#d59b45", wall = "#f4e3ba";

/** The house stands on the ground at y 74 and takes up x 73 to 137, counted from `left`. */
export function drawHouse(c: CanvasRenderingContext2D, left: number, lit: { door: boolean; leftWindow: boolean; rightWindow: boolean }) {
  const house = (x: number, y: number, w: number, h: number, colour: string) => {
    c.fillStyle = colour;
    c.fillRect(left + x, y, w, h);
  };
  function windowPane(x: number, y: number, w: number, h: number, on: boolean) {
    house(x - 1, y - 1, w + 2, h + 2, petrol);
    house(x, y, w, h, on ? gold : "#587a72");
    house(x, y, w, 2, on ? "#f7e5b3" : "#72968d");
    house(x + Math.floor(w / 2), y, 1, h, petrol);
    house(x, y + Math.floor(h / 2), w, 1, petrol);
    house(x - 2, y + h + 1, w + 4, 1, "#b99c82");
  }

  // Chimney.
  house(117, 16, 8, 18, petrol);
  house(119, 18, 4, 16, "#c28c57");
  house(116, 14, 10, 3, petrol);
  // Stepped gable roof over cream walls, as in the house on the site menu.
  house(78, 40, 50, 34, petrol);
  house(80, 40, 46, 32, wall);
  house(80, 68, 46, 4, "#c3ad92");
  for (let row = 0; row < 15; row++) {
    const half = 2 + row * 2;
    house(103 - half, 14 + row * 2, half * 2, 2, petrol);
    if (row > 0) house(105 - half, 14 + row * 2, half * 2 - 4, 2, row % 4 === 3 ? "#c28c57" : roof);
  }
  house(73, 44, 60, 1, petrol);
  house(80, 45, 46, 1, "#d7b979");

  windowPane(84, 51, 9, 11, lit.leftWindow);
  windowPane(113, 51, 9, 11, lit.rightWindow);
  // Front door with a round golden handle and a step.
  house(97, 49, 12, 25, petrol);
  house(99, 51, 8, 21, "#c28c57");
  house(100, 53, 6, 6, lit.door ? gold : "#587a72");
  house(105, 63, 1, 2, "#f3d37c");
  house(95, 72, 16, 2, "#b99c82");
  // Plant by the wall.
  house(128, 68, 8, 6, "#9b6648");
  house(127, 66, 10, 2, "#cf9664");
  house(131, 58, 2, 8, "#496e56");
  house(127, 59, 4, 4, "#6e9668");
  house(133, 56, 4, 5, "#85a677");
  // Light falling out of the door.
  if (lit.leftWindow) { house(93, 74, 20, 2, "#f7e5b3"); house(89, 76, 28, 2, "#f7e5b3"); house(87, 78, 34, 1, "#f1d9a0"); }
}

/** The letter from the joining pictures, pixel for pixel. It is 15 wide and 10 high. */
export function drawLetter(c: CanvasRenderingContext2D, x: number, y: number) {
  const rect = (rx: number, ry: number, w: number, h: number, colour: string) => {
    c.fillStyle = colour;
    c.fillRect(Math.round(rx), Math.round(ry), w, h);
  };
  rect(x, y, 15, 10, "#285451");
  rect(x + 1, y + 1, 13, 8, "#f3d996");
  for (const [offset, row, length] of [[1, 1, 1], [2, 2, 2], [4, 3, 1], [5, 4, 2]]) {
    rect(x + offset, y + row, length, 1, "#b9894d");
    rect(x + 15 - offset - length, y + row, length, 1, "#b9894d");
  }
  rect(x + 6, y + 5, 3, 2, "#c68c43");
}

/** The key from the joining pictures, pixel for pixel. It is 13 wide and 7 high. */
export function drawKey(c: CanvasRenderingContext2D, x: number, y: number) {
  const brown = "#845a32", yellow = "#e6ac3c";
  const pixels: [number, number, number, string][] = [
    [1, 0, 4, brown],
    [0, 1, 1, brown], [1, 1, 4, "#ffe2a0"], [5, 1, 1, brown], [8, 1, 4, "#efb34d"],
    [0, 2, 1, brown], [1, 2, 1, yellow], [2, 2, 4, brown], [6, 2, 6, yellow],
    [0, 3, 13, brown], [4, 3, 1, yellow],
    [0, 4, 1, brown], [1, 4, 4, yellow], [5, 4, 8, brown], [10, 4, 1, yellow],
    [1, 5, 4, brown], [7, 5, 2, brown], [10, 5, 2, brown],
    [10, 6, 2, brown],
  ];
  for (const [dx, dy, length, colour] of pixels) {
    c.fillStyle = colour;
    c.fillRect(x + dx, y + dy, length, 1);
  }
}

/** A quiet strip of ground, 5 pixels deep. */
export function drawGround(c: CanvasRenderingContext2D, width: number, ground: number) {
  c.fillStyle = "#d3b99a";
  c.fillRect(6, ground, width - 12, 2);
  for (let x = 20; x < width - 24; x += 34) c.fillRect(x, ground + 4, 7, 1);
  c.fillStyle = "#e4cbaa";
  c.fillRect(14, ground + 2, width - 28, 1);
}

export type LionPose = "walk" | "stand" | "sit";

/** The lion from the sprite sheet with its shadow. `x` is the left edge of its 40 pixels. */
export function drawLion(c: CanvasRenderingContext2D, lion: HTMLImageElement, x: number, ground: number, pose: LionPose, facingRight: boolean, time: number) {
  const row = pose === "walk" ? 1 : pose === "sit" ? 5 : 0;
  const frame = pose === "walk" ? Math.floor(time * 10) % 6 : pose === "sit" ? Math.floor(time * 4) % 6 : 0;
  c.fillStyle = "#b99c82";
  c.fillRect(x + (facingRight ? 9 : 5), ground, 26, 2);
  c.save();
  // The sitting pose is two pixels shorter in the sprite sheet.
  c.translate(facingRight ? x + 40 : x, ground - (pose === "sit" ? 22 : 24));
  if (facingRight) c.scale(-1, 1);
  c.drawImage(lion, frame * 40, row * 26, 40, 26, 0, 0, 40, 26);
  c.restore();
}
