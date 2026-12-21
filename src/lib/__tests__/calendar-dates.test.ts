import { describe, expect, it } from "vitest";
import { calendarMonth, compactDateRange, nightsBetween, orderDateInputs, rentalDateRange, toDayNumber as day } from "../dates";

describe("shared calendar dates", () => {
  it("keeps incomplete dates in place and orders complete dates in either direction", () => {
    expect(orderDateInputs("2027-01-17", "2026-12-24")).toEqual(["2026-12-24", "2027-01-17"]);
    expect(orderDateInputs("2026-12-24", "2027-01-17")).toEqual(["2026-12-24", "2027-01-17"]);
    expect(orderDateInputs("", "2027-01-17")).toEqual(["", "2027-01-17"]);
  });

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

it("shows the move-out day for one-night and longer rental ranges", () => {
  expect(rentalDateRange(day("2026-12-30"), day("2027-04-19"))).toBe("30 Dec 2026 – 19 Apr 2027");
  expect(rentalDateRange(day("2027-03-27"), day("2027-03-28"), "de")).toBe("27.–28. März 2027");
});
