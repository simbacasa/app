import { describe, expect, it } from "vitest";
import { nextJourney, threadPoints } from "./atmosphere";
import { rider } from "@/lib/star-rider";
import { bubble, riderRight, wishBubble, wishRide, wishTimes } from "./star-wish";

describe("catching the shooting star", () => {
  it("takes the star off the globe until its next journey", () => {
    const view = { lat: 0, lng: 0 };
    const taken = nextJourney(43_000);
    expect(taken).toBeGreaterThan(43_000);
    expect(threadPoints(taken, view)).toEqual([]);
    expect(threadPoints(taken + 8_000 + 3_000, view)).not.toEqual([]);
  });

  it("stops the lion with its wand on the star and its bubble in the picture, and takes it out of sight again", () => {
    for (const pad of [8, 250]) for (const size of [145, 200, 325]) for (const from of [{ x: 15, y: 90 }, { x: 72, y: 70 }, { x: 99, y: 100 }, { x: 130, y: 60 }, { x: 140, y: 15 }]) {
      const wishTime = wishTimes(pad);
      const beside = wishRide(from, size, pad, 3);
      expect(Math.hypot(beside.x, beside.y)).toBeLessThan(2);
      const way = riderRight(from, size) ? 1 : -1;
      const far = from.x + way * (rider.right - rider.wand.x);
      expect(far).toBeGreaterThanOrEqual(0);
      expect(far).toBeLessThanOrEqual(size);
      const words = wishBubble(from, size);
      expect(words.x).toBeGreaterThanOrEqual(0);
      expect(words.x + bubble.width).toBeLessThanOrEqual(size);
      expect(words.y).toBeGreaterThanOrEqual(0);
      const before = from.x + wishRide(from, size, pad, wishTime.enters).x, after = from.x + wishRide(from, size, pad, wishTime.gone).x;
      // The wand's star comes first and the big star's far arm last.
      expect(way > 0 ? before - 8 : size - before - 8).toBeGreaterThanOrEqual(size + pad);
      expect(way > 0 ? after + 52 : size - after + 52).toBeLessThanOrEqual(2 - pad);
    }
  });
});
