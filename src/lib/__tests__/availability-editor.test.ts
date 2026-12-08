import { describe, expect, it } from "vitest";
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
