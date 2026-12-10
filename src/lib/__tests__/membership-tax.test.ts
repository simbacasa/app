import { afterEach, describe, expect, it, vi } from "vitest";
import { GERMAN_STANDARD_VAT_BASIS_POINTS, membershipCheckoutTax, membershipTaxMode, membershipTaxNote, membershipTaxPhase } from "../membership-tax";

afterEach(() => vi.unstubAllEnvs());

describe("membership tax", () => {
  it.each([[1000, 840, 160], [2500, 2101, 399], [5000, 4202, 798], [10000, 8403, 1597], [25001, 21009, 3992]])(
    "expects German gross %i cents to split into net %i and VAT %i",
    (gross, net, vat) => {
      const expectedNet = Math.round(gross * 10_000 / (10_000 + GERMAN_STANDARD_VAT_BASIS_POINTS));
      expect([expectedNet, gross - expectedNet]).toEqual([net, vat]);
    },
  );

  it("uses location-aware Stripe Tax by default and labels prices in both languages", () => {
    vi.stubEnv("STRIPE_MEMBERSHIP_TAX_MODE", undefined);
    expect(membershipCheckoutTax(membershipTaxMode())).toMatchObject({ automatic_tax: { enabled: true } });
    expect(membershipTaxNote("en")).toBe("All prices include VAT.");
    expect(membershipTaxNote("de")).toBe("Alle Preise inkl. MwSt.");
  });

  it("has an explicit no-tax preview mode without VAT claims", () => {
    vi.stubEnv("STRIPE_MEMBERSHIP_TAX_MODE", "off");
    expect(membershipCheckoutTax(membershipTaxMode())).toEqual({});
    expect(membershipTaxNote("en")).toBeNull();
    expect(membershipTaxNote("de")).toBeNull();
  });
  it.each([["DE", 1900, 2101, 399], ["AT", 2000, 2083, 417], ["FR", 2000, 2083, 417], ["ES", 2100, 2066, 434]])(
    "keeps the €25 gross amount in the %s destination test example",
    (_country, rate, net, vat) => {
      const expectedNet = Math.round(2500 * 10_000 / (10_000 + rate));
      expect([expectedNet, 2500 - expectedNet]).toEqual([net, vat]);
    },
  );

  it("uses the destination phase only after its approved test activation", () => {
    const env = {
      STRIPE_MEMBERSHIP_DESTINATION_APPROVAL: "test-approval",
      STRIPE_MEMBERSHIP_DESTINATION_FROM: "2027-01-02T00:00:00Z",
      STRIPE_SECRET_KEY: "sk_test_mock",
    };
    expect(membershipTaxPhase(new Date("2027-01-01"), env)).toBe("german-launch");
    expect(membershipTaxPhase(new Date("2027-01-02"), env)).toBe("destination-test");
    expect(membershipTaxPhase(new Date("2027-01-02"), { ...env, STRIPE_SECRET_KEY: "sk_live_mock" })).toBe("german-launch");
    expect(membershipTaxPhase(new Date("2027-01-02"), { ...env, STRIPE_MEMBERSHIP_DESTINATION_APPROVAL: "" })).toBe("german-launch");
  });
});
