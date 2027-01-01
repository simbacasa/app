import { describe, expect, it } from "vitest";
import { resultCount, shortCount } from "@/components/explore/result-count";

describe("number of posts above the Explore results", () => {
  it("counts homes and home searches", () => {
    expect(resultCount("homes", 22)).toBe("22 homes");
    expect(resultCount("homes", 1)).toBe("1 home");
    expect(resultCount("people", 6)).toBe("6 home searches");
  });
  it("says when only fitting posts are counted", () => {
    expect(resultCount("homes", 1, { fits: true })).toBe("1 home fits your search");
    expect(resultCount("people", 5, { fits: true })).toBe("5 home searches fit your filters");
  });
});

describe("the short count on phones", () => {
  it("says what was found, what comes close, or nothing", () => {
    expect(shortCount("homes", 5, 2, "en")).toBe("5 homes");
    expect(shortCount("people", 1, 0, "en")).toBe("1 search");
    expect(shortCount("homes", 0, 1, "en")).toBe("1 close match");
    expect(shortCount("homes", 0, 0, "en")).toBe("No homes found");
  });
});
