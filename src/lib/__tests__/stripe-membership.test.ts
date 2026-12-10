import { describe, expect, it } from "vitest";
import { amountToCents } from "@/lib/stripe-membership";

describe("membership amounts", () => {
  it("takes whole euros, cents and a comma", () => {
    expect(amountToCents(25)).toBe(2500);
    expect(amountToCents("12.50")).toBe(1250);
    expect(amountToCents("12,5")).toBe(1250);
  });
  it("refuses less than €10 and anything that isn't an amount", () => {
    expect(amountToCents(9.99)).toBeNull();
    expect(amountToCents("ten")).toBeNull();
    expect(amountToCents("10.001")).toBeNull();
    expect(amountToCents(-25)).toBeNull();
    expect(amountToCents(undefined)).toBeNull();
  });
});
