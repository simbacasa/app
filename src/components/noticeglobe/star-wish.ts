import { drawStarRider, rider } from "@/lib/star-rider";
import { starPixels } from "./star-sprite";

/** In seconds: the caught star grows, our lion pops up on it, speaks, and carries the wish away. `pad` is the room between the globe and the edge of the page, in drawn pixels. */
export function wishTimes(pad: number) {
  const leaves = 4;
  // The further the edge of the page, the longer the way, a little faster all the same.
  return { grown: .5, up: .85, words: 1.05, leaves, gone: leaves + 1.1 + Math.min(.8, pad / 400) };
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

/** Where the star stops while the lion speaks: where it was caught, or a little further in where the edge is too close for all of it. */
export const wishStop = (from: Point, size: number): Point =>
  ({ x: Math.max(30, Math.min(size - 30, from.x)), y: Math.max(34, Math.min(size - 23, from.y)) });

/** The middle of the star. It always leaves to the right, where the lion looks. */
export function wishStar(from: Point, size: number, pad: number, time: number): Point {
  const times = wishTimes(pad), stop = wishStop(from, size);
  const shift = 1 - (1 - share(time, 0, times.grown)) ** 2, go = share(time, times.leaves, times.gone) ** 2.2;
  const ahead = size - stop.x + pad + 30;
  // It dips a little first, like someone about to jump.
  const dip = Math.sin(share(time, times.leaves, times.leaves + .35) * Math.PI) * 3;
  return {
    x: from.x + (stop.x - from.x) * shift + ahead * go,
    y: from.y + (stop.y - from.y) * shift - go * Math.min(size * .3, stop.y - 34) + dip + Math.sin(time * 3) * 1.2 * share(time, 0, times.grown),
  };
}

/** The bubble's top left corner: above the helmet, or under the star where there's no room above. `head` is where it points. */
export function wishBubble(from: Point, size: number): Point & { below: boolean; head: number } {
  const stop = wishStop(from, size), head = Math.round(stop.x + rider.star.x - rider.helmet.x);
  const top = stop.y - rider.star.y - bubble.height - 6, below = top < 1;
  return {
    head, below, x: Math.round(Math.max(1, Math.min(size - bubble.width - 1, head - bubble.width + 16))),
    y: Math.round(below ? stop.y + rider.reach + 5 : top),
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

/** The golden trail behind the star, along the way it has just come. */
function drawTrail(context: CanvasRenderingContext2D, from: Point, size: number, pad: number, time: number) {
  const { leaves } = wishTimes(pad), at = (when: number) => wishStar(from, size, pad, Math.max(leaves, when)), now = at(time);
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
  const times = wishTimes(pad), star = wishStar(from, size, pad, time);
  context.globalAlpha = 1;
  if (time > times.leaves) drawTrail(context, from, size, pad, time);
  // It grows a little too far and springs back, and so does the lion.
  const spring = (part: number) => part < .75 ? part / .75 * 1.12 : 1.12 - (part - .75) / .25 * .12;
  const grown = share(time, 0, times.grown), reach = Math.round(5 + (rider.reach - 5) * spring(grown)), up = Math.min(1, spring(share(time, times.grown - .05, times.up)));
  const spell = share(time, times.words + .3, times.leaves - .3), swing = Math.sin(spell * Math.PI * 6) * 3;
  if (reach < 8) {
    for (const pixel of starPixels) {
      context.fillStyle = pixel.colour;
      context.fillRect(Math.round(star.x) - 5 + pixel.x, Math.round(star.y) - 5 + pixel.y, 1, 1);
    }
  } else drawStarRider(context, lion, star.x, star.y, reach, up, swing);
  if (time > times.words && time < times.leaves) drawBubble(context, from, size);
  for (const spark of sparks) {
    const age = (time - spark.delay) / .8;
    if (age <= 0 || age >= 1) continue;
    const far = 8 + spark.far * 1.6 * (1 - (1 - age) ** 2), x = star.x + spark.x * far, y = star.y + spark.y * far + age ** 2 * 4;
    if (age < .5) glint(context, x, y, 1);
    else { context.fillStyle = gold; context.fillRect(Math.round(x), Math.round(y), 1, 1); }
  }
  if (!lion || up < 1) return;
  // The tip of the wand sparkles all the time and sheds a few sparks.
  const tip = { x: star.x + rider.star.x - rider.wand.x - swing, y: star.y + rider.wand.y - rider.star.y + 2 };
  for (let index = 0; index < 7; index++) {
    const age = (time * .9 + index / 7) % 1, side = index * 5 % 7 - 3;
    glint(context, tip.x + side * (1 + age * 1.6), tip.y + age * 17 - 1, age < .55 ? 1 : 0);
  }
  glint(context, tip.x, tip.y, [3, 4, 5, 4][Math.floor(time * 7) % 4]);
  const turn = Math.floor(time * 7) % 2 ? 2 : 3;
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    context.fillStyle = turn > 2 ? pale : gold;
    context.fillRect(Math.round(tip.x) + dx, Math.round(tip.y) + dy, 1, 1);
  }
}
