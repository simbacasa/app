import { expect, it } from "vitest";
import { annualContributionOption, monthlyContributionCents, recurringContributionCents } from "../membership-contribution";

it.each([[5, 500], [10, 1000], ["12", 1200], ["25", 2500], ["50", 5000]])(
  "converts a whole-euro monthly contribution %s into cents",
  (input, cents) => expect(monthlyContributionCents(input)).toBe(cents),
);

it.each(["4", "4.99", "5.00", "12,50", 12.5, "1e2", true, null, "1000000"])(
  "rejects an invalid monthly contribution %s",
  input => expect(monthlyContributionCents(input)).toBeNull(),
);

it.each([[20, 2000, "happy"], [30, 3000, "mighty"], [31, 3100, "custom"]] as const)(
  "accepts the annual contribution %s",
  (input, cents, option) => {
    expect(recurringContributionCents(input, "year")).toBe(cents);
    expect(annualContributionOption(cents)).toBe(option);
    expect(annualContributionOption(cents, "custom")).toBe("custom");
  },
);

it.each([5, 19, 21, 29, "20.00", 20.5, "2e1", "1000000"])("rejects invalid annual contribution %s", amount => {
  expect(recurringContributionCents(amount, "year")).toBeNull();
});

it("keeps Happy Roar available and applies the €30 minimum to Supporter Roar", () => {
  expect(recurringContributionCents(20, "year", "happy")).toBe(2000);
  expect(recurringContributionCents(20, "year", "custom")).toBeNull();
  expect(recurringContributionCents(29, "year", "custom")).toBeNull();
  expect(recurringContributionCents(30, "year", "custom")).toBe(3000);
});

it.each([[30, "happy"], [50, "happy"], [20, "mighty"], [50, "mighty"], [29, "custom"], [50, "unknown"]] as const)(
  "rejects a mismatched annual contribution of %s for %s",
  (amount, option) => expect(recurringContributionCents(amount, "year", option)).toBeNull(),
);
