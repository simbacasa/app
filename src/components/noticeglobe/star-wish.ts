import { drawStarRider, rider } from "@/lib/star-rider";
import { starPixels } from "./star-sprite";

/** In seconds: the star is held, our lion rides in and picks it up with its wand, speaks, and carries the wish away. `pad` is the room between the globe and the edge of the page, in drawn pixels. */
export function wishTimes(pad: number) {
  // The further the edge of the page, the longer the way, a little faster all the same.
  const way = 1.1 + Math.min(.8, pad / 400), arrives = .2 + way, leaves = arrives + 3, gone = leaves + way;
  return { enters: .2, arrives, words: arrives + .2, leaves, gone, end: gone + .3 };
}
/** Screen pixels per drawn pixel, as in our other scenes. */
export const wishPixel = 2;
/** The speech bubble, in drawn pixels. */
export const bubble = { width: 56, height: 14 };

const gold = "#f3ca74", pale = "#fff0be", deep = "#c99646", petrol = "#175756", cream = "#fbf3e1";
const sparks = Array.from({ length: 10 }, (_, index) => {
  const angle = index / 10 * 2 * Math.PI + .3;
  return { x: Math.cos(angle), y: Math.sin(angle), far: index % 2 ? 12 : 17, delay: index % 3 * .05 };
});

type Point = { x: number; y: number };
const share = (time: number, from: number, to: number) => Math.max(0, Math.min(1, (time - from) / (to - from)));

/** The lion stops on the side with more room, so that all of it fits, and looks at the star. */
export const riderRight = (from: Point, size: number) => from.x < size / 2;

/** How far the lion, and the star once it's on the wand, are from where the star was caught. `pad` is the room beside the globe. */
export function wishRide(from: Point, size: number, pad: number, time: number): Point {
  const way = riderRight(from, size) ? -1 : 1, wishTime = wishTimes(pad);
  // In from the edge of the page in a curve, and off at the other edge, higher up.
  const toCome = (1 - share(time, wishTime.enters, wishTime.arrives)) ** 2.4, go = share(time, wishTime.leaves, wishTime.gone) ** 2.2;
  const before = way < 0 ? size + pad - from.x + 24 : from.x + pad + 24;
  const ahead = (way < 0 ? from.x : size - from.x) + pad + 66;
  const dip = Math.sin(share(time, wishTime.leaves, wishTime.leaves + .35) * Math.PI) * 3;
  return { x: -way * before * toCome + way * ahead * go, y: toCome * 26 - go * Math.min(size * .3, Math.max(0, from.y - 20)) + dip + Math.sin(time * 3) * 1.2 };
}

/** The top left corner of the lion's picture. */
const corner = (from: Point, size: number, ride: Point): Point => riderRight(from, size)
  ? { x: from.x - rider.wand.x + ride.x, y: from.y - rider.wand.y + ride.y }
  : { x: from.x + rider.wand.x + ride.x, y: from.y - rider.wand.y + ride.y };

/** The bubble's top left corner: above the helmet, or under the star where there's no room above. `head` is where it points. */
export function wishBubble(from: Point, size: number): Point & { below: boolean; head: number } {
  const way = riderRight(from, size) ? 1 : -1, head = Math.round(from.x + way * (rider.helmet.x - rider.wand.x));
  const top = from.y - rider.wand.y - bubble.height - 6, below = top < 1;
  return {
    head, below, x: Math.round(Math.max(1, Math.min(size - bubble.width - 1, way > 0 ? head - 16 : head - bubble.width + 16))),
    y: Math.round(below ? from.y - rider.wand.y + rider.bottom + 6 : top),
  };
}

function glint(context: CanvasRenderingContext2D, x: number, y: number, arm: number) {
  x = Math.round(x); y = Math.round(y);
  context.fillStyle = gold;
  context.fillRect(x - arm, y, arm * 2 + 1, 1);
  context.fillRect(x, y - arm, 1, arm * 2 + 1);
  context.fillStyle = pale;
  context.fillRect(x, y, 1, 1);
}

function drawBubble(context: CanvasRenderingContext2D, from: Point, size: number) {
  const { x, y, below, head } = wishBubble(from, size), { width, height } = bubble;
  const r = (X: number, Y: number, w: number, h: number, colour: string) => { context.fillStyle = colour; context.fillRect(X, Y, w, h); };
  r(x + 1, y, width - 2, height, petrol); r(x, y + 1, width, height - 2, petrol);
  r(x + 1, y + 1, width - 2, height - 2, cream);
  // The point towards the lion.
  for (let step = 0; step < 4; step++) {
    const Y = below ? y - step : y + height - 1 + step;
    r(head - 3 + step, Y, 7 - step * 2, 1, petrol);
    if (step < 3) r(head - 2 + step, Y, 5 - step * 2, 1, cream);
  }
}

/** The golden trail behind the big star, along the way it has just come. */
function drawTrail(context: CanvasRenderingContext2D, from: Point, size: number, pad: number, time: number) {
  const way = riderRight(from, size) ? 1 : -1;
  const at = (when: number) => {
    const { x, y } = wishRide(from, size, pad, when);
    return { x: from.x + x + way * (rider.star.x - rider.wand.x), y: from.y + y + rider.star.y - rider.wand.y };
  };
  const now = at(time);
  for (const [down, colour, tall, length] of [[-5, gold, 2, 17], [1, pale, 3, 22], [7, deep, 2, 14], [12, gold, 1, 10]] as const) {
    for (let step = length; step > 0; step--) {
      const a = at(time - step * .016), b = at(time - (step - 1) * .016);
      if (Math.abs(a.x - now.x) < 1) continue;
      context.globalAlpha = (1 - step / (length + 1)) * .9;
      context.fillStyle = colour;
      const left = Math.round(Math.min(a.x, b.x)), right = Math.round(Math.max(a.x, b.x));
      context.fillRect(left, Math.round(a.y + down), Math.max(1, right - left), tall);
    }
  }
  context.globalAlpha = 1;
  for (let spark = 0; spark < 5; spark++) {
    const back = at(time - .12 - spark * .07);
    if (Math.abs(back.x - now.x) > 14) glint(context, back.x, back.y - 12 + spark * 37 % 27, spark % 2 + 1);
  }
}

export function drawWish(context: CanvasRenderingContext2D, from: Point, size: number, pad: number, time: number, lion?: HTMLImageElement) {
  context.globalAlpha = 1;
  const wishTime = wishTimes(pad), right = riderRight(from, size), ride = wishRide(from, size, pad, time), way = right ? 1 : -1;
  const spell = share(time, wishTime.words + .4, wishTime.words + 2.2), swing = spell > 0 && spell < 1 ? Math.sin(spell * Math.PI * 4) * 3 : 0;
  const held = time < wishTime.arrives;
  const star = held ? { x: from.x, y: from.y + Math.sin(time * 3) * 1.2 } : { x: from.x + ride.x + way * swing, y: from.y + ride.y };
  if (lion && time > wishTime.enters && time < wishTime.gone) {
    drawTrail(context, from, size, pad, time);
    const { x, y } = corner(from, size, ride);
    drawStarRider(context, lion, x, y, !right, swing);
  }
  if (time > wishTime.words && time < wishTime.leaves) drawBubble(context, from, size);
  if (time < wishTime.gone) {
    const left = Math.round(star.x) - 5, top = Math.round(star.y) - 5;
    for (const pixel of starPixels) {
      context.fillStyle = pixel.colour;
      context.fillRect(left + pixel.x, top + pixel.y, 1, 1);
    }
  }
  // Once when it's caught and once when the wand has it.
  for (const begins of [0, wishTime.arrives]) for (const spark of sparks) {
    const age = (time - begins - spark.delay) / .7;
    if (age <= 0 || age >= 1) continue;
    const far = 5 + spark.far * (1 - (1 - age) ** 2), x = from.x + spark.x * far, y = from.y + spark.y * far + age ** 2 * 4;
    if (age < .5) glint(context, x, y, 1);
    else { context.fillStyle = gold; context.fillRect(Math.round(x), Math.round(y), 1, 1); }
  }
  // What the wand shakes out while it swings.
  if (spell > 0 && time < wishTime.leaves + .2) for (let index = 0; index < 9; index++) {
    const age = (time - wishTime.words - .4 - index * .22) / .8;
    if (age <= 0 || age >= 1) continue;
    glint(context, from.x + (index * 7 % 13 - 6) * (.5 + age), from.y + 5 + age * 20, age < .6 ? 1 : 0);
  }
}
