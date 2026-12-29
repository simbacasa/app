import { describe, expect, it } from "vitest";
import { resultCount } from "@/components/explore/result-count";

describe("number of posts above the Explore results", () => {
  it("counts homes and home searches in the chosen place", () => {
    expect(resultCount("homes", 22, { place: "Berlin" })).toBe("22 homes in Berlin");
    expect(resultCount("homes", 1, { place: "Berlin", around: true })).toBe("1 home in and around Berlin");
    expect(resultCount("people", 6)).toBe("6 home searches");
  });
  it("says when only fitting posts are counted", () => {
    expect(resultCount("homes", 1, { fits: true })).toBe("1 home fits your search");
    expect(resultCount("people", 5, { fits: true })).toBe("5 home searches fit your filters");
  });
});
