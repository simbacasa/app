import { describe, it, expect } from "vitest";
import { fitPercent, fitSegments, FIT_SEGMENTS } from "../fit-meter";
import type { NearMiss, Shortfall } from "../matching";

const near = (...shortfalls: Shortfall[]): NearMiss => ({ shortfalls, score: 0 });
const partial = (availableNights: number, wantedNights: number): Shortfall => ({
  kind: "partialAvailability", availableNights, wantedNights, overlapStart: 0, overlapEnd: availableNights,
});

describe("fitPercent", () => {
  it("uses the share of free nights when only some nights are free", () => {
    expect(fitPercent(near(partial(16, 19)))).toBe(84);
    expect(fitPercent(near(partial(10, 20)))).toBe(50);
  });

  it("multiplies the night share by the budget as a share of the price", () => {
    expect(fitPercent(near(partial(18, 18 + 2), { kind: "overBudget", overByCents: 500, share: 0.8 }))).toBe(72);
  });

  it("counts how far over budget a home is", () => {
    expect(fitPercent(near({ kind: "overBudget", overByCents: 200, share: 50 / 52 }))).toBe(96);
    expect(fitPercent(near({ kind: "overBudget", overByCents: 35000, share: 50 / 400 }))).toBe(12);
  });

  it("is 0 when the home is free on none of the nights", () => {
    expect(fitPercent(near({ kind: "startsLate", availableFrom: 3, daysLate: 3 }))).toBe(0);
    expect(fitPercent(near({ kind: "endsEarly", availableUntil: 3, daysShort: 3 }))).toBe(0);
  });

  it("takes off a quarter for each other criterion that misses", () => {
    expect(fitPercent(near({ kind: "hostMinStay", hostMinNights: 28, wantedNights: 19 }))).toBe(75);
    expect(fitPercent(near(
      { kind: "overBudget", overByCents: 100, share: 0.8 },
      { kind: "tooSmall", sleeps: 1, needed: 2 },
    ))).toBe(60);
  });

  it("counts min and max stay as one criterion", () => {
    expect(fitPercent(near(
      { kind: "hostMinStay", hostMinNights: 28, wantedNights: 19 },
      { kind: "hostMaxStay", hostMaxNights: 10, wantedNights: 19 },
    ))).toBe(75);
  });

  it("never shows 100% on a near miss", () => {
    expect(fitPercent(near(partial(199, 200)))).toBe(99);
    expect(fitPercent(near())).toBe(99);
  });
});

describe("fitSegments", () => {
  it("rounds down so only 100% fills every block", () => {
    expect(fitSegments(84)).toBe(8);
    expect(fitSegments(99)).toBe(9);
    expect(fitSegments(100)).toBe(FIT_SEGMENTS);
    expect(fitSegments(0)).toBe(0);
  });
});
