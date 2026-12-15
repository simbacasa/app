import { describe, expect, it } from "vitest";
import { exploreHref } from "../explore-href";

describe("old search links land in Explore", () => {
  it("keeps home search dates and drops the old occupancy filter", () => {
    expect(exploreHref("homes", { city: "Berlin", checkIn: "2027-01-10", checkOut: "2027-02-14", guests: "1" }))
      .toBe("/explore?city=Berlin&checkIn=2027-01-10&checkOut=2027-02-14");
  });
  it("opens People looking with the host's filters", () => {
    expect(exploreHref("people", { city: "Berlin", maxPrice: "40" })).toBe("/explore?tab=people&city=Berlin&maxPrice=40");
  });
  it("drops an old tab value and array params, and works with no params", () => {
    expect(exploreHref("homes", { tab: "people", a: ["x", "y"] })).toBe("/explore");
    expect(exploreHref("people")).toBe("/explore?tab=people");
    expect(exploreHref("homes", new URLSearchParams("sort=newest&tab=homes"))).toBe("/explore?sort=newest");
  });
});
