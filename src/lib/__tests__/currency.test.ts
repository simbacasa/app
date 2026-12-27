import { expect, it } from "vitest";
import { namesOtherCurrency } from "../currency";

it.each([
  ["£1,100 a month", "GBP", false],
  ["1100 a month", "GBP", false],
  ["€900 a month in London", "GBP", true],
  ["900 euros", "GBP", true],
  ["$80 a night", "CAD", false],
  ["80 USD a night", "CAD", true],
  ["$80 a night", "CHF", true],
  ["1200 CHF", "CHF", false],
])("reads the currency named in %s for %s", (post, currency, expected) => {
  expect(namesOtherCurrency(post, currency)).toBe(expected);
});
