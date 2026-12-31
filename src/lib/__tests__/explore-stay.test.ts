import { describe, expect, it } from "vitest";
import { toDayNumber as d } from "../dates";
import { acceptsStayLength, freeOnDay, readOpenStart, readStayLength, stayNote, searchRequestsStayLength, stayLengthEnd } from "../explore-stay";

const today = d("2027-01-01");
const month = { amount: 1, unit: "month" as const, moveIn: null };
const fortnight = { amount: 2, unit: "week" as const, moveIn: null };
const span = (start: string, end: string) => ({ startDay: d(start), endDay: d(end) });

describe("Explore stays by duration", () => {
  it("uses calendar months without overflowing shorter months", () => {
    expect(stayLengthEnd(d("2027-01-31"), month)).toBe(d("2027-02-28"));
  });

  it("rejects malformed or oversized durations", () => {
    expect(readStayLength({ when: "length", length: "367", lengthUnit: "night" })).toBeNull();
    expect(readStayLength({ when: "length", length: "2", lengthUnit: "month", moveIn: "2027-02-30" })).toBeNull();
  });

  it("does not join disconnected periods or relax a host's limits", () => {
    const home = { blocks: [span("2027-01-01", "2027-01-09"), span("2027-01-11", "2027-01-23")], minNights: null, maxNights: null };
    expect(acceptsStayLength(home, fortnight, today)).toBe(false);
    expect(acceptsStayLength({ ...home, blocks: [span("2027-01-01", "2027-02-01")], minNights: 15 }, fortnight, today)).toBe(false);
  });

  it("honours an explicit move-in date and fixed-stay offers", () => {
    const block = span("2027-01-10", "2027-01-24");
    const home = { blocks: [block], minNights: null, maxNights: null, fixedStayPrice: { ...block, cents: 10000 } };
    expect(acceptsStayLength(home, fortnight, today)).toBe(true);
    expect(acceptsStayLength(home, { ...fortnight, moveIn: d("2027-01-11") }, today)).toBe(false);
  });

  it("filters searches by an individual requested period", () => {
    const periods = [span("2027-01-05", "2027-01-12"), span("2027-02-10", "2027-02-24")];
    expect(searchRequestsStayLength(periods, fortnight, today)).toBe(true);
    expect(searchRequestsStayLength(periods, { ...fortnight, moveIn: d("2027-01-05") }, today)).toBe(false);
  });

  it("fits a length anywhere inside the chosen period", () => {
    const chosen = { ...month, earliest: d("2027-02-01"), latest: d("2027-04-30") };
    const home = (start: string, end: string) => ({ blocks: [span(start, end)], minNights: null, maxNights: null });
    expect(acceptsStayLength(home("2027-03-10", "2027-04-20"), chosen, today)).toBe(true);
    expect(acceptsStayLength(home("2027-01-05", "2027-02-20"), chosen, today)).toBe(false);
    expect(acceptsStayLength(home("2027-04-10", "2027-06-20"), chosen, today)).toBe(false);
    const open = (day: string) => ({ blocks: [], openEndedStartDay: d(day), minNights: null, maxNights: null });
    expect(acceptsStayLength(open("2027-03-30"), chosen, today)).toBe(true);
    expect(acceptsStayLength(open("2027-04-10"), chosen, today)).toBe(false);
  });

  it("reads the period and refuses one that is too short", () => {
    const raw = { when: "length", length: "1", lengthUnit: "month", earliest: "2027-02-01", latest: "2027-04-30" };
    expect(readStayLength(raw)).toEqual({ ...month, earliest: d("2027-02-01"), latest: d("2027-04-30") });
    expect(readStayLength({ ...raw, latest: "2027-02-10" })).toBeNull();
  });

  it("takes a start date without an end date", () => {
    expect(readOpenStart({ when: "from", earliest: "2027-02-01" })).toBe(d("2027-02-01"));
    expect(readOpenStart({ earliest: "2027-02-01" })).toBeNull();
    const home = { blocks: [span("2027-01-20", "2027-02-10")], minNights: 7, maxNights: null };
    expect(freeOnDay(home, d("2027-02-01"))).toBe(true);
    expect(freeOnDay(home, d("2027-02-05"))).toBe(false);
    expect(freeOnDay(home, d("2027-01-10"))).toBe(false);
  });

  it("says what the choice means", () => {
    expect(stayNote({ start: d("2027-02-01"), end: d("2027-04-30"), length: "1 month" }))
      .toBe("Free for 1 month at some point between 1 Feb 2027 and 30 Apr 2027.");
    expect(stayNote({ start: null, end: null })).toBeNull();
  });
});
