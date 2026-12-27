import { describe, expect, it } from "vitest";
import { toDayNumber } from "../dates";
import { resolveDraftPeriod, resolveDraftStart, statedYears } from "../draft-dates";

const today = toDayNumber("2026-12-27");

describe("statedYears", () => {
  it("reads long and short years without mistaking other numbers for one", () => {
    expect([...statedYears("1.2.27 – 31.3.28, March 2029")].sort()).toEqual(["2027", "2028", "2029"]);
    expect([...statedYears("from 1 Feb 27 to June '28")].sort()).toEqual(["2027", "2028"]);
    expect([...statedYears("3 March until 28 March, 14 qm, 45 € per night, 1.2.")]).toEqual([]);
  });
});

describe("resolveDraftPeriod", () => {
  it.each([
    ["a short year", "1.2.27 – 31.3.27", "2027-02-01", "2027-03-31", "2027-02-01", "2027-03-31", false],
    ["no year", "3 March until 28 March", "--03-03", "--03-28", "2027-03-03", "2027-03-28", true],
    ["a period under way", "1 December to 31 January", "--12-01", "--01-31", "2026-12-01", "2027-01-31", true],
    ["a year written once over New Year", "28 December to 10 January 2027", "--12-28", "2027-01-10", "2026-12-28", "2027-01-10", false],
    ["a year written once", "1 March to 31 May 2027", "--03-01", "2027-05-31", "2027-03-01", "2027-05-31", false],
    ["a year only at the start", "1 December 2027 to 5 January", "2027-12-01", "--01-05", "2027-12-01", "2028-01-05", false],
    ["whole months", "March to April", "--03", "--04", "2027-03-01", "2027-04-30", true],
    ["a year the assistant made up", "3 March until 28 March", "2029-03-03", "2029-03-28", "2027-03-03", "2027-03-28", true],
  ])("reads %s", (_, post, start, end, expectedStart, expectedEnd, guessed) => {
    expect(resolveDraftPeriod({ start, end }, post, today)).toEqual({ start: expectedStart, end: expectedEnd, guessed });
  });

  it("drops past, reversed and unreadable periods", () => {
    expect(resolveDraftPeriod({ start: "2025-01-01", end: "2025-02-01" }, "January 2025", today)).toBeNull();
    expect(resolveDraftPeriod({ start: "2027-05-01", end: "2027-04-01" }, "2027", today)).toBeNull();
    expect(resolveDraftPeriod({ start: "soon", end: "2027-04-01" }, "2027", today)).toBeNull();
  });
});

it("reads the start of an open-ended stay", () => {
  expect(resolveDraftStart("--02-01", "from 1 February", today)).toEqual({ start: "2027-02-01", guessed: true });
  expect(resolveDraftStart("2027-02-01", "from 1.2.27", today)).toEqual({ start: "2027-02-01", guessed: false });
  expect(resolveDraftStart(null, "soon", today)).toEqual({ start: null, guessed: false });
});
