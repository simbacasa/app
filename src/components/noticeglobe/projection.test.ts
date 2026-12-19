import { describe, expect, it } from "vitest";
import { project, projectVisibleDestination } from "./projection";

describe("NoticeGlobe destination visibility", () => {
  it("preserves the geographic projection for visible pin anchors", () => {
    const view = { lat: 41, lng: 29 };
    expect(projectVisibleDestination(52.52, 13.405, view)).toEqual(project(52.52, 13.405, view));
  });

  it("excludes the visible rim buffer, antipodes and hidden cities sharing a screen position", () => {
    const view = { lat: 0, lng: 0 };
    expect(project(0, 60, view).x).toBeCloseTo(project(0, 120, view).x);
    expect(projectVisibleDestination(0, 60, view)).toBeDefined();
    for (const longitude of [89, 90, 91, 120, 180, -120]) {
      expect(projectVisibleDestination(0, longitude, view)).toBeUndefined();
    }
  });
});
