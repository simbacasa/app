import { expect, it } from "vitest";
import { monthlyContributionCents } from "../membership-contribution";

it.each([[5, 500], [10, 1000], ["12", 1200], ["25", 2500], ["50", 5000]])(
  "converts a whole-euro monthly contribution %s into cents",
  (input, cents) => expect(monthlyContributionCents(input)).toBe(cents),
);

it.each(["4", "4.99", "5.00", "12,50", 12.5, "1e2", true, null, "1000000"])(
  "rejects an invalid monthly contribution %s",
  input => expect(monthlyContributionCents(input)).toBeNull(),
);
