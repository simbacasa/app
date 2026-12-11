import { describe, expect, it } from "vitest";
import { availabilityOverview } from "@/lib/availability-overview";
import { toDayNumber } from "@/lib/dates";
import { listingDateRange } from "@/lib/listing-detail-copy";

describe("listing availability overview", () => {
  it("keeps all separate periods, splits tentative dates, and excludes checkout days", () => {
    const day = toDayNumber;
    const { available, ranges, months } = availabilityOverview([
      { startDay: day("2027-06-02"), endDay: day("2027-06-04") },
      { startDay: day("2026-12-30"), endDay: day("2027-01-03") },
    ], [day("2027-01-01"), day("2027-06-04")]);

    expect(ranges).toEqual([
      { start: day("2026-12-30"), last: day("2026-12-31"), maybe: false },
      { start: day("2027-01-01"), last: day("2027-01-01"), maybe: true },
      { start: day("2027-01-02"), last: day("2027-01-02"), maybe: false },
      { start: day("2027-06-02"), last: day("2027-06-03"), maybe: false },
    ]);
    expect(months).toEqual(["2026-12", "2027-01", "2027-06"]);
    expect(available.has(day("2027-06-04"))).toBe(false);
  });

  it("handles absent dates and formats single days without duplication", () => {
    expect(availabilityOverview([], []).ranges).toEqual([]);
    const day = toDayNumber("2027-01-01");
    expect(listingDateRange(day, day)).toBe("1 Jan 2027");
  });
});
