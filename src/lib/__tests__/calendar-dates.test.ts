import { describe, expect, it } from "vitest";
import { calendarMonth, compactDateRange, nightsBetween, toDayNumber as day } from "../dates";

describe("shared calendar dates", () => {
  it("uses a Monday-first grid and includes leap day", () => {
    const february = calendarMonth(2028, 1);
    expect(february.weekdays[0]).toBe("Mon");
    expect(february.days[0]).toBeNull();
    expect(february.days[1]).toBe(day("2028-02-01"));
    expect(february.days.at(-1)).toBe(day("2028-02-29"));
    expect(calendarMonth(2028, 1, "de").label).toBe("Februar 2028");
  });

  it("keeps check-out exclusive across daylight saving changes", () => {
    expect(nightsBetween(day("2027-03-27"), day("2027-03-29"))).toBe(2);
  });

  it("shows each year across New Year and compresses a single month", () => {
    expect(compactDateRange(day("2026-12-17"), day("2026-12-24"))).toBe("17–24 Dec 2026");
    expect(compactDateRange(day("2026-12-17"), day("2027-02-16"))).toBe("17 Dec 2026 – 16 Feb 2027");
  });
});
