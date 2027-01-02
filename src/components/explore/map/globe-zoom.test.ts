import { describe, expect, it } from "vitest";
import { project, projectVisibleDestination } from "@/components/noticeglobe/projection";
import { cities, closestZoom, groupView, nameSides, nearbyZoom, pinRoom, turned, zoomed } from "./globe-zoom";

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
  it("writes a name beside its pin only where it covers nothing", () => {
    expect(nameSides([{ x: .5, y: .5, name: "Berlin" }, { x: .2, y: .5 }], 400)).toEqual(["below", undefined]);
    const [hamburg, berlin] = nameSides([{ x: .5, y: .5, name: "Hamburg" }, { x: .5, y: .6, name: "Berlin" }], 400);
    expect(hamburg).not.toBe("below");
    expect(berlin).toBe("below");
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
  it("parts a shared pin into one pin for each city", () => {
    const width = 358, shared = [places[1], places[2], places[3]], closest = closestZoom(cities(places), width);
    const view = groupView(shared, places, { lat: 41, lng: 13 }, closest, width)!;
    const pins = shared.map(({ lat, lng }) => projectVisibleDestination(lat, lng, view)!);
    pins.forEach((a, index) => pins.slice(index + 1).forEach(b => expect(Math.hypot(a.x - b.x, a.y - b.y) * width).toBeGreaterThan(pinRoom)));
    // Nothing more to part: the towns around one city, or already as close as it gets.
    expect(groupView(places.slice(0, 2), places, { lat: 41, lng: 13 }, closest, width)).toBeUndefined();
    expect(groupView(shared, places, { ...view, zoom: closest }, closest, width)).toBeUndefined();
  });
  it("comes out of a city with the other cities around it in sight", () => {
    const seen = (found: typeof places, closest: number) => {
      const view = { ...berlin, zoom: nearbyZoom(cities(found), berlin, closest) };
      return { zoom: view.zoom, names: found.filter(({ lat, lng }) => projectVisibleDestination(lat, lng, view)).map(({ name }) => name) };
    };
    expect(seen(places, 6).names).toEqual(["Potsdam", "Berlin", "Leipzig", "Hamburg"]);
    // Further apart, it starts further out.
    const far = seen([places[1], place("Lisbon", 38.72, -9.14), place("Athens", 37.98, 23.73)], 9);
    expect(far.names).toEqual(["Berlin", "Lisbon", "Athens"]);
    expect(far.zoom).toBeGreaterThan(2);
    expect(seen([places[1]], 6).zoom).toBe(2);
  });
});
