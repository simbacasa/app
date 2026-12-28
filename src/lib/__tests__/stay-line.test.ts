import { describe, expect, it } from "vitest";
import { stayLine, stayMoment } from "../stay-line";

const stay = (starts_on: number | null, ends_on: number | null) => ({ starts_on, ends_on });

describe("who stayed with whom", () => {
  it("knows whether a stay is ahead, going on or over", () => {
    expect(stayMoment([stay(110, 120)], 100)).toBe("ahead");
    expect(stayMoment([stay(100, 120)], 100)).toBe("now");
    expect(stayMoment([stay(90, null)], 100)).toBe("now");
    expect(stayMoment([stay(90, 100)], 100)).toBe("past");
    expect(stayMoment([stay(80, 90), stay(110, 120)], 100)).toBe("now");
    expect(stayMoment([stay(null, null)], 100)).toBeNull();
    expect(stayMoment([], 100)).toBeNull();
  });

  it("says it from the member's side", () => {
    expect(stayLine({ name: "Cleo", asHost: false, moment: "past" })).toBe("You stayed with Cleo");
    expect(stayLine({ name: "Ben", asHost: true, moment: "ahead" })).toBe("Ben will stay with you");
    expect(stayLine({ name: "Ben", asHost: true, moment: null })).toBe("Ben’s stay with you");
  });
});
