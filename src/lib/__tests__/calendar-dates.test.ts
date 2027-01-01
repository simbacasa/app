import { describe, expect, it } from "vitest";
import { calendarMonth, compactDateRange, nightsBetween, orderDateInputs, rentalDateRange, shortDay, shortPeriods, toDayNumber as day } from "../dates";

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

describe("several periods in short", () => {
  const period = (start: string, end: string) => ({ startDay: day(start), endDay: day(end) });
  const winter = [period("2026-12-23", "2027-01-13"), period("2027-02-01", "2027-02-28")];

  const today = day("2027-01-01");
  const short = (periods: { startDay: number; endDay: number }[], letters = 40, locale: "en" | "de" = "en") => shortPeriods(periods, locale, letters, today);

  it("leaves out this year", () => {
    expect(short(winter)).toEqual({ shown: ["23 Dec – 13 Jan", "1–28 Feb"], rest: 0 });
    expect(short(winter.slice(0, 1))).toEqual({ shown: ["23 Dec – 13 Jan"], rest: 0 });
    expect(short(winter, 40, "de").shown[1]).toBe("1.–28. Feb.");
    expect(short([])).toEqual({ shown: [], rest: 0 });
    expect(shortDay(day("2027-03-01"), "en", today)).toBe("1 Mar");
    expect(shortDay(day("2028-03-01"), "en", today)).toBe("1 Mar 2028");
  });
  it("names the year once another one is involved", () => {
    expect(short([period("2028-01-03", "2028-01-10"), period("2028-02-01", "2028-02-05")]).shown).toEqual(["3–10 Jan", "1–5 Feb 2028"]);
    expect(short([winter[1], period("2028-02-01", "2028-02-05")]).shown).toEqual(["1–28 Feb 2027", "1–5 Feb 2028"]);
    expect(short([period("2026-02-01", "2027-02-05")]).shown).toEqual(["1 Feb 2026 – 5 Feb 2027"]);
  });
  it("counts what doesn't fit", () => {
    const many = [...winter, period("2027-03-03", "2027-04-02"), period("2027-05-03", "2027-06-02")];
    expect(short(many, 30)).toEqual({ shown: ["23 Dec – 13 Jan", "1–28 Feb"], rest: 2 });
    expect(short(many, 0)).toEqual({ shown: ["23 Dec – 13 Jan"], rest: 3 });
  });
});
