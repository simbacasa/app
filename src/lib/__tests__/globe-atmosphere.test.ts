import { expect, it } from "vitest";
import { nightLights, subsolarPoint, threadPoints } from "@/app/brand-lab/noticeglobe/atmosphere";
import { previewScrollDelta } from "@/app/brand-lab/noticeglobe/preview-scroll";
import { project } from "@/app/brand-lab/noticeglobe/projection";

it("tracks the seasons and opposite solar longitudes twelve hours apart", () => {
  const june = subsolarPoint(Date.UTC(2026, 5, 21, 12));
  const december = subsolarPoint(Date.UTC(2026, 11, 21, 12));
  const midnight = subsolarPoint(Date.UTC(2026, 5, 22));
  expect(june.lat).toBeCloseTo(23.44, 1);
  expect(december.lat).toBeCloseTo(-23.44, 1);
  expect(Math.abs(june.lng)).toBeLessThan(3);
  expect(Math.abs(midnight.lng)).toBeGreaterThan(177);
  expect(project(june.lat, june.lng, june).z).toBeCloseTo(1);
  expect(project(june.lat, june.lng, { lat: -june.lat, lng: june.lng + 180 }).z).toBeCloseTo(-1);
});

it("projects the symbolic trail on either hemisphere and pauses between journeys", () => {
  const view = { lat: 0, lng: 90 };
  expect(threadPoints(10_500, view).at(-1)?.z).toBeGreaterThan(.8);
  expect(threadPoints(31_500, view).at(-1)?.z).toBeLessThan(-.8);
  expect(threadPoints(45_000, view)).toEqual([]);
});


it("keeps night points off the day-facing hemisphere", () => {
  const sun = { lat: 0, lng: 0 };
  expect(nightLights(sun, sun)).toEqual([]);
  const night = nightLights({ lat: 0, lng: 180 }, sun);
  expect(night.length).toBeGreaterThanOrEqual(4);
  expect(night.every(point => point.z > .12 && point.opacity <= .64)).toBe(true);
});

it("centres a compact preview and keeps the heading reachable for a tall preview", () => {
  expect(previewScrollDelta({ top: 700, height: 440 }, 0, 780)).toBe(530);
  expect(previewScrollDelta({ top: 700, height: 900 }, 24, 780)).toBe(662);
});
