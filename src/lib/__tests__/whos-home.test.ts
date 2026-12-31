import { expect, it, vi } from "vitest";
import { HOUSES, roomBehind, streetLayout } from "../whos-home";
import { DAYS, OTHER_WEEKS, type WhosHomeArt } from "../whos-home-rooms";

it.each([320, 360, 390, 430, 768, 1440, 2560])("fits all four houses on a screen of %s pixels", screen => {
  const { width, house, left, door } = streetLayout(screen);
  expect(left).toBeGreaterThanOrEqual(0);
  expect(left + house * HOUSES.length).toBeLessThanOrEqual(width);
  // The door and the window beside it stay on their own house.
  expect(door(0)).toBeGreaterThan(left);
  expect(door(0) + 30).toBeLessThanOrEqual(left + house);
});

it("shows another scene behind the golden door each day, and four more every second week", () => {
  const golden = HOUSES.findIndex(house => !house.room), titles = (from: number, days: number) => Array.from({ length: days }, (_, i) => roomBehind(golden, new Date(2027, 0, from + i)).title);
  expect(DAYS.map(({ day }) => day)).toEqual(["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]);
  // Monday 4 January to Sunday 17 January 2027.
  expect(titles(4, 7).filter(title => OTHER_WEEKS.some(room => room.title === title))).toHaveLength(4);
  expect(titles(11, 7)).toEqual([...DAYS.slice(1), DAYS[0]].map(({ title }) => title));
  expect(new Set(titles(4, 14)).size).toBe(11);
  expect(titles(18, 14)).toEqual(titles(4, 14));
  expect(roomBehind(0, new Date(2027, 0, 4))).toBe(roomBehind(0, new Date(2027, 0, 15)));
});

it("draws every room at every moment, tapped or not", () => {
  const c = new Proxy({} as Record<string, unknown>, { get: (kept, key: string) => kept[key] ??= vi.fn(), set: (kept, key: string, value) => { kept[key] = value; return true; } });
  for (const room of [...HOUSES.map((_, i) => roomBehind(i, new Date(2027, 0, 3))), ...DAYS, ...OTHER_WEEKS]) {
    for (const t of [0, .6, 1.4, 2.3, 8, 60]) for (const p of [0, .4, 99]) room.draw(c as unknown as CanvasRenderingContext2D, {} as WhosHomeArt, t, p);
  }
  for (const [, y, w, h] of (c.fillRect as ReturnType<typeof vi.fn>).mock.calls) {
    expect([y, w, h].every(Number.isFinite)).toBe(true);
    expect(w).toBeGreaterThanOrEqual(0);
  }
});
