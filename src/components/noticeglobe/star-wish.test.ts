import { describe, expect, it } from "vitest";
import { nextJourney, threadPoints } from "./atmosphere";
import { rider } from "@/lib/star-rider";
import { bubble, wishBubble, wishStar, wishStop, wishTimes } from "./star-wish";

describe("catching the shooting star", () => {
  it("takes the star off the globe until its next journey", () => {
    const view = { lat: 0, lng: 0 };
    const taken = nextJourney(43_000);
    expect(taken).toBeGreaterThan(43_000);
    expect(threadPoints(taken, view)).toEqual([]);
    expect(threadPoints(taken + 8_000 + 3_000, view)).not.toEqual([]);
  });

  it("grows the star where it was caught, with lion and bubble in the picture, and flies to the right edge of the page", () => {
    for (const pad of [8, 250]) for (const size of [145, 200, 325]) for (const from of [{ x: 4, y: 70 }, { x: 72, y: 70 }, { x: 99, y: 100 }, { x: 130, y: 60 }, { x: 140, y: 15 }]) {
      const times = wishTimes(pad);
      expect(wishStar(from, size, pad, 0)).toEqual(from);
      const stop = wishStop(from, size), speaking = wishStar(from, size, pad, 2);
      expect(Math.hypot(speaking.x - stop.x, speaking.y - stop.y)).toBeLessThan(2);
      const wand = stop.x + rider.star.x - rider.wand.x;
      for (const edge of [wand, stop.x - 25]) { expect(edge).toBeGreaterThanOrEqual(0); expect(edge).toBeLessThanOrEqual(size); }
      const words = wishBubble(from, size);
      expect(words.x).toBeGreaterThanOrEqual(0);
      expect(words.x + bubble.width).toBeLessThanOrEqual(size);
      expect(words.y).toBeGreaterThanOrEqual(0);
      expect(words.y + bubble.height).toBeLessThanOrEqual(size);
      const gone = wishStar(from, size, pad, times.gone).x - 26;
      expect(gone - size).toBeGreaterThanOrEqual(pad);
    }
  });
});
