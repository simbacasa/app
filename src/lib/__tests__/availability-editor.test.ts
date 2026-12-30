import { describe, expect, it } from "vitest";
import { periodsOverlap } from "../availability";
import { availabilityRange } from "../../components/availability-editor";

describe("availability range", () => {
  it("includes the first and last day", () => {
    expect(availabilityRange(10, 13)).toEqual([10, 11, 12, 13]);
  });

  it("also supports selecting the last day first", () => {
    expect(availabilityRange(13, 10)).toEqual([10, 11, 12, 13]);
  });

  it("supports a single day", () => {
    expect(availabilityRange(10, 10)).toEqual([10]);
  });
});

describe("availability periods", () => {
  it("recognises overlaps and accepts adjacent or disconnected stays", () => {
    const first = { start: "2027-01-01", end: "2027-01-10" };
    expect(periodsOverlap([{ start: "2027-01-02", end: "2027-01-03" }, first])).toBe(true);
    expect(periodsOverlap([first, { start: "2027-01-10", end: "2027-01-18" }])).toBe(false);
    expect(periodsOverlap([first, { start: "2027-04-10", end: "2027-04-18" }])).toBe(false);
  });
});
