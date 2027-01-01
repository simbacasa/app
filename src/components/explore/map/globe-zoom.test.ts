import { describe, expect, it } from "vitest";
import { project, projectVisibleDestination } from "@/components/noticeglobe/projection";
import { cities, closestZoom, pinRoom, turned, zoomed } from "./globe-zoom";

const berlin = { lat: 52.52, lng: 13.405 };

describe("zooming in on the globe", () => {
  it("keeps the land under the fingers", () => {
    const view = { lat: 45, lng: 10 };
    const before = projectVisibleDestination(berlin.lat, berlin.lng, view)!;
    const after = projectVisibleDestination(berlin.lat, berlin.lng, zoomed(view, 3, 6, { x: before.x - .5, y: before.y - .5 }))!;
    expect(after.x).toBeCloseTo(before.x, 1);
    expect(after.y).toBeCloseTo(before.y, 1);
  });
  it("follows a finger at every zoom", () => {
    for (const zoom of [1, 6]) {
      const at = projectVisibleDestination(berlin.lat, berlin.lng, turned({ ...berlin, zoom }, .1, .05))!;
      expect(at.x).toBeCloseTo(.6, 1);
      expect(at.y).toBeCloseTo(.55, 1);
    }
  });
  it("stays between the whole globe and its closest step", () => {
    expect(zoomed(berlin, .3, 6).zoom).toBe(1);
    expect(zoomed(berlin, 9, 6).zoom).toBe(6);
  });
  it("hides places that left the round globe", () => {
    const view = { lat: 0, lng: 0 };
    expect(projectVisibleDestination(0, 30, view)).toEqual(project(0, 30, view));
    expect(projectVisibleDestination(0, 30, { ...view, zoom: 4 })).toBeUndefined();
  });
  const place = (name: string, lat: number, lng: number, count = 1) => ({ name, label: name, lat, lng, count, href: name });
  const places = [place("Potsdam", 52.4, 13.06), place("Berlin", 52.52, 13.405, 9), place("Leipzig", 51.34, 12.37), place("Hamburg", 53.55, 9.99), place("Tokyo", 35.68, 139.69)];
  it("counts the towns around a city to its pin", () => {
    expect(cities(places).map(city => city.map(({ name }) => name))).toEqual([["Berlin", "Potsdam"], ["Leipzig"], ["Hamburg"], ["Tokyo"]]);
  });
  it("stops as soon as every city has its own pin", () => {
    const width = 358, zoom = closestZoom(cities(places), width);
    const view = { lat: 52, lng: 13, zoom };
    const [a, b] = [places[1], places[2]].map(({ lat, lng }) => projectVisibleDestination(lat, lng, view)!);
    const apart = Math.hypot(a.x - b.x, a.y - b.y) * width;
    expect(apart).toBeGreaterThan(pinRoom);
    expect(apart).toBeLessThan(pinRoom + 8);
    // Cities far apart need no more than a little closer.
    expect(closestZoom(cities([places[1], places[4]]), width)).toBe(2);
  });
});
