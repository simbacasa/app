import { describe, expect, it } from "vitest";
import { rentReceipt } from "../rent-receipt";

const home = { priceNightCents: null, priceWeekCents: null, priceMonthCents: 78000, fixedStayPrice: null,
  mandatoryCosts: "None", utilityStatus: "included" as const, recurringMandatoryCost: null, oneTimeMandatoryCostCents: null, depositCents: 0 };
const receipt = (values: object) => rentReceipt({ ...home, ...values }, "EUR");
const monthly = { cents: 9000, period: "month" as const };

describe("rentReceipt", () => {
  it("has no rows when there is only the rent", () => {
    expect(receipt({})).toEqual({ rows: [], apart: [], notes: ["Utilities included. No other mandatory costs."] });
  });

  it("names the only extra cost in the host's words", () => {
    expect(receipt({ recurringMandatoryCost: monthly, mandatoryCosts: "Electricity and internet", depositCents: 78000 })).toEqual({
      rows: [{ label: "Rent", amount: "€780" }, { label: "Electricity and internet", amount: "€90" }],
      apart: [{ label: "Refundable deposit", amount: "€780" }], notes: ["Utilities included."],
    });
    expect(receipt({ oneTimeMandatoryCostCents: 5000, mandatoryCosts: "Cleaning" }).apart).toEqual([{ label: "Cleaning", amount: "€50 once" }]);
  });

  it("keeps the host's words on their own line when they are long or cover two amounts", () => {
    const both = receipt({ recurringMandatoryCost: monthly, oneTimeMandatoryCostCents: 5000, mandatoryCosts: "Internet, cleaning", utilityStatus: "not_included" });
    expect(both.rows[1]).toEqual({ label: "Regular costs", amount: "€90" });
    expect(both.apart).toEqual([{ label: "One-time costs", amount: "€50" }]);
    expect(both.notes).toEqual(["Utilities not included.", "Costs are for: Internet, cleaning"]);
    const text = "Electricity and internet, paid to the landlord";
    expect(receipt({ recurringMandatoryCost: monthly, mandatoryCosts: text }).notes).toContain(`Costs are for: ${text}`);
  });

  it("says the unit when the costs are counted differently", () => {
    expect(receipt({ priceWeekCents: 25000, recurringMandatoryCost: monthly, mandatoryCosts: "Internet" }).rows.map(row => row.amount))
      .toEqual(["€250 per week", "€780 per month", "€90 per month"]);
  });

  it("counts a one-time cost into the price for a whole stay", () => {
    const fixed = receipt({ priceMonthCents: null, fixedStayPrice: { cents: 120000, startDay: 10, endDay: 40 }, oneTimeMandatoryCostCents: 5000, mandatoryCosts: "Cleaning" });
    expect(fixed.rows).toEqual([{ label: "Rent", amount: "€1,200" }, { label: "Cleaning", amount: "€50 once" }]);
    expect(fixed.apart).toEqual([]);
  });

  it("never loses a cost without an amount", () => {
    expect(receipt({ mandatoryCosts: "Cleaning", utilityStatus: null }).notes).toEqual(["Other mandatory costs: Cleaning"]);
    expect(receipt({ mandatoryCosts: null, utilityStatus: null }).notes).toEqual(["Additional costs not specified."]);
    expect(receipt({ utilityStatus: "partly_included" }).notes).toEqual(["Utilities partly included. No other mandatory costs."]);
  });
});
