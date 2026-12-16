import { describe, expect, it } from "vitest";
import { threadPoints } from "./atmosphere";

describe("NoticeGlobe shooting-star orbit", () => {
  it("passes behind the globe and reappears within a 30-second journey", () => {
    const view = { lat: 0, lng: 0 };
    const head = (elapsed: number) => threadPoints(elapsed, view).at(-1);
    expect(head(5_000)?.z).toBeGreaterThan(0);
    expect(head(15_000)?.z).toBeLessThan(0);
    expect(head(25_000)?.z).toBeGreaterThan(0);
    expect(threadPoints(30_000, view)).toEqual([]);
  });

  it("leaves one tapered trail that fades out at both ends of a journey", () => {
    const view = { lat: 0, lng: 0 };
    const points = threadPoints(5_000, view);
    expect(points[0].alpha).toBe(0);
    expect(points.at(-1)?.alpha).toBe(1);
    expect(threadPoints(29_900, view).at(-1)?.alpha).toBeLessThan(.1);
  });
});
