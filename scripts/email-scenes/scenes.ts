import { drawHouse, drawKey, drawLetter } from "../../src/lib/scene-objects";
import { PUBLISHING_SCENE_DURATION, publishingSceneRenderer } from "../../src/lib/publishing-scene";
import { drawGoldenHeart } from "../../src/lib/support-scene";

/** The still pictures in our emails. The lion, house, letter, key and heart are the ones from the website. */
type Context = CanvasRenderingContext2D;
type Images = Record<"lion" | "pin" | "street" | "berlin" | "sofa" | "room" | "desk" | "letterbox", HTMLImageElement>;
type Pose = "stand" | "walk" | "crouch" | "sit";

export const width = 270, height = 90;
const petrol = "#285451", gold = "#fbc44f", cream = "#faf5e8";
/** The lions' feet, as in the joining pictures. */
const ground = 78;

function rect(c: Context, x: number, y: number, w: number, h: number, colour: string) {
  c.fillStyle = colour;
  c.fillRect(x, y, w, h);
}

function lion(c: Context, images: Images, x: number, pose: Pose, facing: "left" | "right", feet = ground, frame = 0) {
  const row = { stand: 0, walk: 1, crouch: 4, sit: 5 }[pose];
  rect(c, x + (facing === "right" ? 9 : 5), feet, 26, 2, "#b9a888");
  c.save();
  // The low poses are two pixels shorter in the sprite sheet.
  c.translate(facing === "right" ? x + 40 : x, feet - (row >= 4 ? 22 : 24));
  if (facing === "right") c.scale(-1, 1);
  c.drawImage(images.lion, frame * 40, row * 26, 40, 26, 0, 0, 40, 26);
  c.restore();
}

/** The house's step stands on y 74 in the shared drawing. */
function house(c: Context, x: number, lit: boolean) {
  rect(c, x + 2, 73, 62, 2, "#c2b795");
  c.save();
  c.translate(0, -1);
  drawHouse(c, x - 73, { door: lit, leftWindow: lit, rightWindow: lit });
  c.restore();
}

function bubble(c: Context, x: number, y: number, w: number, h: number, tail: "left" | "right") {
  rect(c, x + 1, y, w - 2, h, petrol);
  rect(c, x, y + 1, w, h - 2, petrol);
  rect(c, x + 1, y + 1, w - 2, h - 2, cream);
  const tip = tail === "left" ? x + 4 : x + w - 8;
  rect(c, tip, y + h - 1, 4, 1, cream);
  for (let row = 0; row < 3; row++) {
    const from = tail === "left" ? tip - 1 : tip + 1 + row;
    rect(c, from, y + h + row, 4 - row, 1, petrol);
    if (row < 2) rect(c, from + 1, y + h + row, 2 - row, 1, cream);
  }
}

function question(c: Context, x: number, y: number) {
  for (const [dx, dy, w, h] of [[1, 0, 5, 2], [0, 1, 2, 3], [5, 1, 2, 4], [3, 5, 3, 2], [3, 6, 2, 2], [3, 9, 2, 2]]) rect(c, x + dx, y + dy, w, h, petrol);
}

function dots(c: Context, x: number, y: number) {
  for (let dot = 0; dot < 3; dot++) rect(c, x + dot * 5, y, 3, 3, petrol);
}

function smallHeart(c: Context, x: number, y: number) {
  for (const [dx, dy, w] of [[1, 0, 2], [4, 0, 2], [0, 1, 7], [0, 2, 7], [1, 3, 5], [2, 4, 3], [3, 5, 1]]) rect(c, x + dx, y + dy, w, 1, "#d59b45");
}

function smallHouse(c: Context, x: number, y: number) {
  for (let row = 0; row < 6; row++) rect(c, x + 6 - row, y + row, 2 + row * 2, 1, petrol);
  rect(c, x + 2, y + 6, 10, 7, petrol);
  rect(c, x + 6, y + 8, 3, 5, gold);
}

function sparkle(c: Context, x: number, y: number, size = 2) {
  rect(c, x - size, y, size * 2 + 1, 1, gold);
  rect(c, x, y - size, 1, size * 2 + 1, gold);
}

/** A wall calendar in the style of the dates icon. Days are counted from 0, seven to a week. */
function calendar(c: Context, x: number, y: number, mark: (day: number) => string | undefined) {
  rect(c, x, y, 65, 50, petrol);
  rect(c, x + 2, y + 2, 61, 9, "#7faaa0");
  rect(c, x + 2, y + 13, 61, 35, "#f6e8cd");
  for (const ring of [12, 49]) { rect(c, x + ring, y - 4, 4, 9, petrol); rect(c, x + ring + 1, y - 3, 2, 6, "#b2c9bb"); }
  for (let day = 0; day < 28; day++) {
    rect(c, x + 5 + (day % 7) * 8, y + 16 + Math.floor(day / 7) * 8, 7, 6, mark(day) ?? "#d9c9a6");
  }
}

const between = (day: number, from: number, to: number) => day >= from && day <= to;

export const scenes: Record<string, (c: Context, images: Images) => void> = {
  // Host and guest at the door. The key changes hands.
  keys(c, images) {
    c.drawImage(images.street, 0, 0);
    house(c, 156, true);
    lion(c, images, 116, "stand", "left");
    lion(c, images, 58, "stand", "right");
    drawKey(c, 100, ground - 15);
  },
  // Someone says they stayed here. The host isn't sure yet.
  "who-is-it"(c, images) {
    c.drawImage(images.street, 0, 0);
    house(c, 156, true);
    lion(c, images, 116, "sit", "left");
    lion(c, images, 40, "stand", "right");
    bubble(c, 104, 33, 17, 17, "right");
    question(c, 109, 36);
  },
  // The host at home, wondering whether anyone came.
  "found-someone"(c, images) {
    c.drawImage(images.street, 0, 0);
    house(c, 128, true);
    lion(c, images, 80, "sit", "left");
    bubble(c, 66, 33, 17, 17, "right");
    question(c, 71, 36);
  },
  // Out in the city, with a home in mind.
  "found-home"(c, images) {
    c.drawImage(images.berlin, 0, 0);
    lion(c, images, 112, "sit", "left", 81);
    bubble(c, 88, 30, 28, 21, "right");
    smallHouse(c, 92, 34);
    question(c, 107, 35);
  },
  "dates-changed"(c, images) {
    c.drawImage(images.room, 0, 0);
    calendar(c, 92, 9, day => between(day, 8, 10) ? "#a9c9bf" : between(day, 17, 19) ? gold : undefined);
    lion(c, images, 164, "sit", "left");
  },
  "dates-cancelled"(c, images) {
    c.drawImage(images.room, 0, 0);
    calendar(c, 92, 9, day => between(day, 9, 11) ? "#a9c9bf" : undefined);
    lion(c, images, 164, "crouch", "left");
  },
  "dates-open"(c, images) {
    c.drawImage(images.room, 0, 0);
    calendar(c, 92, 9, day => between(day, 9, 11) ? gold : undefined);
    lion(c, images, 164, "sit", "left");
    bubble(c, 163, 31, 17, 17, "left");
    question(c, 168, 34);
  },
  "dates-running"(c, images) {
    c.drawImage(images.room, 0, 0);
    calendar(c, 92, 9, day => between(day, 7, 13) ? gold : undefined);
    lion(c, images, 164, "sit", "left");
  },
  // One date to remember.
  "one-date"(c, images) {
    c.drawImage(images.room, 0, 0);
    calendar(c, 92, 9, day => day === 17 ? gold : undefined);
    lion(c, images, 164, "sit", "left");
  },
  // Welcomed at the house, with the golden heart above them.
  "new-member"(c, images) {
    c.drawImage(images.street, 0, 0);
    house(c, 156, true);
    lion(c, images, 116, "sit", "left");
    lion(c, images, 60, "sit", "right");
    drawGoldenHeart(c, 103, 40);
    sparkle(c, 96, 49);
    sparkle(c, 121, 44, 1);
  },
  // A letter waits on the doorstep.
  "letter-waiting"(c, images) {
    c.drawImage(images.street, 0, 0);
    house(c, 150, true);
    drawLetter(c, 172, 64);
    lion(c, images, 104, "walk", "right", ground, 2);
  },
  // Reading the post at home.
  "letter-home"(c, images) {
    c.drawImage(images.sofa, 0, 0);
    lion(c, images, 97, "sit", "right", 80);
    drawLetter(c, 134, 70);
    sparkle(c, 154, 64);
    sparkle(c, 158, 72, 1);
  },
  // Still at home, waiting to see who comes by.
  "at-home"(c, images) {
    c.drawImage(images.sofa, 0, 0);
    lion(c, images, 101, "sit", "right", 80);
  },
  // Coming home to lit windows.
  "welcome-back"(c, images) {
    c.drawImage(images.street, 0, 0);
    house(c, 150, true);
    lion(c, images, 84, "walk", "right", ground, 1);
  },
  // A bow and a golden heart.
  thanks(c, images) {
    c.drawImage(images.street, 0, 0);
    lion(c, images, 115, "crouch", "left");
    drawGoldenHeart(c, 121, 36);
    sparkle(c, 112, 45);
    sparkle(c, 140, 40, 1);
  },
  // The group, in the middle of a chat.
  "telegram-group"(c, images) {
    c.drawImage(images.sofa, 0, 0);
    lion(c, images, 96, "sit", "right", 66);
    lion(c, images, 48, "stand", "right", 81);
    lion(c, images, 160, "stand", "left", 81);
    bubble(c, 72, 34, 21, 13, "left");
    dots(c, 76, 39);
    bubble(c, 148, 33, 17, 13, "right");
    smallHeart(c, 153, 36);
  },
  // Off to the next chapter together.
  "next-chapter"(c, images) {
    c.drawImage(images.berlin, 0, 0);
    lion(c, images, 60, "walk", "right", 81, 0);
    lion(c, images, 108, "walk", "right", 81, 2);
    lion(c, images, 156, "walk", "right", 81, 4);
    for (const [x, y, size] of [[104, 46, 2], [152, 42, 2], [205, 52, 2], [196, 40, 1], [56, 50, 1]]) sparkle(c, x, y, size);
  },
  // The quiet ones, for serious news. No lion, so nothing looks cheerful.
  "quiet-desk"(c, images) {
    c.drawImage(images.desk, 0, 0);
    drawLetter(c, 179, 34);
  },
  "quiet-letterbox"(c, images) { c.drawImage(images.letterbox, 0, 0); },
  "quiet-house"(c, images) {
    c.drawImage(images.street, 0, 0);
    house(c, 103, false);
  },
  "quiet-room"(c, images) {
    c.drawImage(images.sofa, 0, 0);
    drawLetter(c, 112, 42);
  },
  // The board before a post goes up. The lion walks past in two moments, so each half comes from the other one.
  "quiet-board"(c, images) {
    for (const [from, time] of [[0, 1.5], [90, 0]]) {
      c.save();
      c.beginPath();
      c.rect(from, 0, from ? width - from : 90, height);
      c.clip();
      board(c, images, "offer", time);
      c.restore();
    }
  },
  "home-online"(c, images) { board(c, images, "offer"); },
  "search-online"(c, images) { board(c, images, "search"); },
};

/** The scene that plays after publishing, by default its end. */
function board(c: Context, images: Images, kind: "offer" | "search", time = PUBLISHING_SCENE_DURATION) {
  c.save();
  c.translate(-44, 1);
  publishingSceneRenderer(c, images.lion, images.pin, kind)(time);
  c.restore();
  rect(c, 0, 0, width, 1, "#f1dfab");
  c.drawImage(c.canvas, 0, 88, width, 1, 0, 89, width, 1);
}
