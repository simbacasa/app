import { expect, it, vi } from "vitest";
import { HOUSES, roomBehind, streetLayout } from "../whos-home";
import { ROOMS, type WhosHomeArt } from "../whos-home-rooms";

it.each([320, 360, 390, 430, 768, 1440, 2560])("fits all four houses on a screen of %s pixels", screen => {
  const { width, house, left, door } = streetLayout(screen);
  expect(left).toBeGreaterThanOrEqual(0);
  expect(left + house * HOUSES.length).toBeLessThanOrEqual(width);
  // The door and the window beside it stay on their own house.
  expect(door(0)).toBeGreaterThan(left);
  expect(door(0) + 30).toBeLessThanOrEqual(left + house);
});

it("deals every room out over the days, never twice in a day or two days running", () => {
  const street = (day: number) => HOUSES.map((_, i) => roomBehind(i, new Date(2027, 0, day)));
  expect(new Set(ROOMS.map(({ title }) => title)).size).toBe(ROOMS.length);
  expect(ROOMS.length % 2).toBe(0);
  for (let day = 1; day < 800; day++) expect(new Set([...street(day), ...street(day + 1)]).size).toBe(8);
  // Within a week everything has been behind some door, and sooner or later everything is behind every door.
  for (let day = 1; day < 100; day++) expect(new Set([0, 1, 2, 3, 4, 5, 6].flatMap(i => street(day + i))).size).toBe(ROOMS.length);
  HOUSES.forEach((_, i) => expect(new Set(Array.from({ length: 200 }, (_, day) => roomBehind(i, new Date(2027, 0, day)))).size).toBe(ROOMS.length));
  // It stays the same all day.
  expect(roomBehind(2, new Date(2027, 5, 1, 0, 1))).toBe(roomBehind(2, new Date(2027, 5, 1, 23, 59)));
});

it("draws every room at every moment, tapped or not", () => {
  const c = new Proxy({} as Record<string, unknown>, { get: (kept, key: string) => kept[key] ??= vi.fn(), set: (kept, key: string, value) => { kept[key] = value; return true; } });
  for (const room of ROOMS) {
    for (const t of [0, .6, 1.4, 2.3, 8, 60]) for (const p of [0, .4, 99]) room.draw(c as unknown as CanvasRenderingContext2D, {} as WhosHomeArt, t, p);
  }
  for (const [, y, w, h] of (c.fillRect as ReturnType<typeof vi.fn>).mock.calls) {
    expect([y, w, h].every(Number.isFinite)).toBe(true);
    expect(w).toBeGreaterThanOrEqual(0);
  }
});
