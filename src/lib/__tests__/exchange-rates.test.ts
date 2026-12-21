import { expect, it } from "vitest";
import { toDayNumber } from "../dates";
import { convertIndicative, type RateSnapshot } from "../exchange-rates";

const today = toDayNumber("2027-01-08");
const snapshot: RateSnapshot = {
  source: "Frankfurter / ECB",
  rates: {
    USD: { referenceDate: "2027-01-07", rate: 1.2 },
    GBP: { referenceDate: "2027-01-06", rate: .8 },
    CHF: { referenceDate: "2026-12-29", rate: .9 },
  },
};

it("converts through the common EUR reference without rounding", () => {
  expect(convertIndicative(100, "USD", "GBP", snapshot, today)).toBeCloseTo(100 * .8 / 1.2, 10);
  expect(convertIndicative(120, "USD", "EUR", snapshot, today)).toBe(100);
});

it("keeps unavailable and stale comparisons unknown", () => {
  expect(convertIndicative(100, "USD", "CHF", snapshot, today)).toBeUndefined();
  expect(convertIndicative(100, "USD", "IDR", snapshot, today)).toBeUndefined();
  expect(convertIndicative(100, "EUR", "USD", null, today)).toBeUndefined();
  expect(convertIndicative(100, "USD", "USD", null, today)).toBe(100);
});
