import { describe, expect, it } from "vitest";
import { periodsOverlap, stayEnd } from "../availability";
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

describe("calendar duration", () => {
  it("adds weeks without treating the move-out day as an extra night", () => {
    expect(stayEnd("2027-01-03", 3, "weeks")).toBe("2027-01-24");
  });

  it("clamps calendar months and years at the destination month boundary", () => {
    expect(stayEnd("2026-11-30", 3, "months")).toBe("2027-02-28");
    expect(stayEnd("2028-02-29", 2, "years")).toBe("2030-02-28");
  });

  it("rejects invalid starts and lengths", () => {
    expect(stayEnd("2027-02-29", 1, "days")).toBe("");
    expect(stayEnd("2027-02-28", 0, "weeks")).toBe("");
  });

  it("recognises overlaps and accepts adjacent or disconnected stays", () => {
    const first = { start: "2027-01-01", end: "2027-01-10" };
    expect(periodsOverlap([{ start: "2027-01-02", end: "2027-01-03" }, first])).toBe(true);
    expect(periodsOverlap([first, { start: "2027-01-10", end: "2027-01-18" }])).toBe(false);
    expect(periodsOverlap([first, { start: "2027-04-10", end: "2027-04-18" }])).toBe(false);
  });
});
