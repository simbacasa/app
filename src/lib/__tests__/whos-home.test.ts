import { expect, it, vi } from "vitest";
import { HOUSES, roomBehind, streetLayout } from "../whos-home";
import { DAYS, type WhosHomeArt } from "../whos-home-rooms";

it.each([320, 360, 390, 430, 768, 1440, 2560])("fits all four houses on a screen of %s pixels", screen => {
  const { width, house, left, door } = streetLayout(screen);
  expect(left).toBeGreaterThanOrEqual(0);
  expect(left + house * HOUSES.length).toBeLessThanOrEqual(width);
  // The door and the window beside it stay on their own house.
  expect(door(0)).toBeGreaterThan(left);
  expect(door(0) + 30).toBeLessThanOrEqual(left + house);
});

it("shows another scene behind the golden door each day of the week", () => {
  const golden = HOUSES.findIndex(house => !house.room);
  expect(DAYS.map(({ day }) => day)).toEqual(["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]);
  expect(new Set(DAYS.map((_, day) => roomBehind(golden, day).title)).size).toBe(7);
  expect(roomBehind(0, 1)).toBe(roomBehind(0, 5));
});

it("draws every room at every moment, tapped or not", () => {
  const c = new Proxy({} as Record<string, unknown>, { get: (kept, key: string) => kept[key] ??= vi.fn(), set: (kept, key: string, value) => { kept[key] = value; return true; } });
  for (const room of [...HOUSES.map((_, i) => roomBehind(i, 0)), ...DAYS]) {
    for (const t of [0, .6, 1.4, 2.3, 8, 60]) for (const p of [0, .4, 99]) room.draw(c as unknown as CanvasRenderingContext2D, {} as WhosHomeArt, t, p);
  }
  for (const [, y, w, h] of (c.fillRect as ReturnType<typeof vi.fn>).mock.calls) {
    expect([y, w, h].every(Number.isFinite)).toBe(true);
    expect(w).toBeGreaterThanOrEqual(0);
  }
});
