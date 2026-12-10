import { describe, expect, it } from "vitest";
import { crossBorderTurnoverHold, turnoverReview } from "../membership-turnover";

const now = new Date("2027-01-01T10:00:00Z");
const row = (year: number, relevant: number, external: number | null) => ({
  asOf: "2027-01-01T09:00:00Z", year, domesticNetCents: 2_000_000, euB2cRelevantNetCents: relevant,
  otherInternationalNetCents: 300_000, b2bNetCents: 500_000, externalRelevantNetCents: external,
});
const report = (...rows: ReturnType<typeof row>[]) => JSON.stringify(rows);

describe("EU turnover review", () => {
  it("adds relevant turnover from elsewhere in the company without mixing years or including domestic or B2B sales", () => {
    const input = report(row(2026, 500_000, 300_000), row(2027, 400_000, 20_000));
    const review = turnoverReview(now, input);
    expect(review.years.map((year) => year.relevantNetCents)).toEqual([420_000, 800_000]);
    expect(review.level).toBe("warning");
    expect(crossBorderTurnoverHold(now, input)).toBe(false);
  });

  it.each([900_000, 1_000_000])("holds test checkout at %i cents before another transaction", (amount) => {
    const input = report(row(2026, 10_000, 0), row(2027, amount - 20_000, 20_000));
    expect(turnoverReview(now, input).level).toBe(amount === 900_000 ? "urgent" : "threshold");
    expect(crossBorderTurnoverHold(now, input)).toBe(true);
  });

  it("holds an unusually large custom contribution before it could cross the limit", () => {
    const input = report(row(2026, 0, 0), row(2027, 840_000, 0));
    expect(crossBorderTurnoverHold(now, input, 160_000)).toBe(true);
    expect(crossBorderTurnoverHold(now, input, 2_500)).toBe(false);
  });

  it("holds for unknown external turnover or stale reports even with low Stripe turnover", () => {
    expect(crossBorderTurnoverHold(now, report(row(2026, 0, null), row(2027, 0, 0)))).toBe(true);
    expect(crossBorderTurnoverHold(now, "{")).toBe(true);
    expect(crossBorderTurnoverHold(new Date("2027-01-03"), report(row(2026, 0, 0), row(2027, 0, 0)))).toBe(true);
  });
});
