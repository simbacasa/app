import { expect, it } from "vitest";
import { normaliseRequestPeriods, requestPeriods } from "../request-periods";
import { toDayNumber } from "../dates";
import { matchPeople } from "../people-search";

it("keeps disconnected requested periods separate and normalises touching ranges", () => {
  const ranges = normaliseRequestPeriods({
    checkIn: "2027-01-02", checkOut: "2027-01-05",
    requestedPeriods: [
      { start: "2027-01-12", end: "2027-01-15" },
      { start: "2027-01-02", end: "2027-01-05" },
      { start: "2027-01-05", end: "2027-01-07" },
    ],
  });
  const expected = [
    { startDay: toDayNumber("2027-01-02"), endDay: toDayNumber("2027-01-07") },
    { startDay: toDayNumber("2027-01-12"), endDay: toDayNumber("2027-01-15") },
  ];
  expect(ranges).toEqual(expected);
  expect(requestPeriods({ checkIn: 100, checkOut: 103 })).toEqual([{ startDay: 100, endDay: 103 }]);
});

it("does not match availability that falls in the gap between requested periods", () => {
  const request = {
    checkIn: 30, checkOut: 40, requestedPeriods: [{ startDay: 10, endDay: 20 }, { startDay: 30, endDay: 40 }],
    guests: 1, roomType: "either" as const, maxBudgetCents: null, budgetPeriod: null,
    currency: "EUR", cityLat: 52.52, cityLng: 13.405,
  };
  expect(matchPeople([request], { checkIn: 20, checkOut: 30 })).toEqual({ exact: [], near: [] });
  expect(matchPeople([request], { checkIn: 10, checkOut: 20 }).exact[0]?.request).toBe(request);
  expect(matchPeople([request], { checkIn: 10, checkOut: 40 }).exact[0]?.request).toBe(request);
  expect(matchPeople([request], {
    availability: [{ startDay: 10, endDay: 14 }, { startDay: 15, endDay: 20 }],
  }).exact).toHaveLength(0);
  expect(matchPeople([{ ...request, requestedPeriods: [
    { startDay: 10, endDay: 12 }, { startDay: 30, endDay: 40 },
  ] }], { checkIn: 30, checkOut: 40, minNights: 7 }).exact).toHaveLength(1);
});
