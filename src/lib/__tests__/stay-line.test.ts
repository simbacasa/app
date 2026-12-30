import { describe, expect, it } from "vitest";
import { isCurrentStay, stayLine, stayMoment } from "../stay-line";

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

  it("keeps a stay on My Posts only while it's current or waiting for this member", () => {
    const base = { dates: [stay(80, 90)], cancelled: false, denied: false, reviewDue: false, datesFree: false };
    expect(isCurrentStay(base, 100)).toBe(false);
    expect(isCurrentStay({ ...base, reviewDue: true }, 100)).toBe(true);
    expect(isCurrentStay({ ...base, cancelled: true, datesFree: true }, 100)).toBe(true);
    const ahead = { ...base, dates: [stay(110, 120)] };
    expect(isCurrentStay(ahead, 100)).toBe(true);
    expect(isCurrentStay({ ...ahead, cancelled: true }, 100)).toBe(false);
    expect(isCurrentStay({ ...ahead, denied: true }, 100)).toBe(false);
    expect(isCurrentStay({ ...base, dates: [stay(90, null)] }, 100)).toBe(true);
    expect(isCurrentStay({ ...base, dates: [stay(null, null)] }, 100)).toBe(false);
  });
});
