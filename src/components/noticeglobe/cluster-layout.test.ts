import { describe, expect, it } from "vitest";
import { fanPositions } from "./cluster-layout";

describe("NoticeGlobe cluster fan", () => {
  it("keeps labels on separate rows and unfolds inward from either edge", () => {
    const left = fanPositions({ x: .08, y: .1 }, 4, 440);
    const right = fanPositions({ x: .92, y: .9 }, 4, 440);
    expect(left).toHaveLength(4);
    expect(left.every(point => point.x > .08 && point.y > 0 && point.side === "right")).toBe(true);
    expect(right.every(point => point.x < .92 && point.y < 1 && point.side === "left")).toBe(true);
    expect((left[1].y - left[0].y) * 440).toBeCloseTo(42);
  });

  it("fits dense clusters in two labelled wings at phone widths", () => {
    const width = 300;
    const points = fanPositions({ x: .97, y: .93 }, 11, width);
    expect(points).toHaveLength(11);
    for (const point of points) {
      expect(point.y).toBeGreaterThan(0);
      expect(point.y).toBeLessThan(1);
      const labelEdge = point.side === "left"
        ? point.x * width - 10 - point.labelWidth
        : point.x * width + 10 + point.labelWidth;
      expect(labelEdge).toBeGreaterThanOrEqual(0);
      expect(labelEdge).toBeLessThanOrEqual(width);
    }
    expect(new Set(points.map(point => point.side))).toEqual(new Set(["left", "right"]));
  });
});
