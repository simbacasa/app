import { describe, expect, it } from "vitest";
import { project, projectVisibleDestination } from "@/components/noticeglobe/projection";
import { atClosest, closest, turned, wheelPastLimit, zoomed } from "./globe-zoom";

const berlin = { lat: 52.52, lng: 13.405 };

describe("zooming in on the globe", () => {
  it("keeps the land under the fingers", () => {
    const view = { lat: 45, lng: 10 };
    const before = projectVisibleDestination(berlin.lat, berlin.lng, view)!;
    const after = projectVisibleDestination(berlin.lat, berlin.lng, zoomed(view, 3, { x: before.x - .5, y: before.y - .5 }))!;
    expect(after.x).toBeCloseTo(before.x, 1);
    expect(after.y).toBeCloseTo(before.y, 1);
  });
  it("follows a finger at every zoom", () => {
    for (const zoom of [1, closest]) {
      const at = projectVisibleDestination(berlin.lat, berlin.lng, turned({ ...berlin, zoom }, .1, .05))!;
      expect(at.x).toBeCloseTo(.6, 1);
      expect(at.y).toBeCloseTo(.55, 1);
    }
  });
  it("stays between the whole globe and its closest step", () => {
    expect(zoomed(berlin, .3).zoom).toBe(1);
    expect(atClosest(zoomed(berlin, 9))).toBe(true);
  });
  it("hides places that left the round globe", () => {
    const view = { lat: 0, lng: 0 };
    expect(projectVisibleDestination(0, 30, view)).toEqual(project(0, 30, view));
    expect(projectVisibleDestination(0, 30, { ...view, zoom: closest })).toBeUndefined();
  });
  it("opens the map only with a second turn of the wheel", () => {
    const past = wheelPastLimit();
    const turn = (timeStamp: number, atLimit: boolean) => past({ timeStamp, deltaY: -120, deltaMode: 0, ctrlKey: false }, atLimit);
    expect([turn(1000, false), turn(1100, true), turn(1200, true), turn(1300, true)]).not.toContain(true);
    expect(turn(2000, true)).toBe(false);
    expect(turn(2100, true)).toBe(true);
  });
});
