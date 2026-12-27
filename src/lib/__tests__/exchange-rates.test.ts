import { afterEach, expect, it, vi } from "vitest";
import { approximatePrices } from "../accommodation-cost";
import { currencyFor } from "../currency";
import { toDayNumber } from "../dates";
import { convertIndicative, searchCurrencyFor, type RateSnapshot } from "../exchange-rates";
import { exchangeRateSnapshot } from "../frankfurter-rates";

afterEach(() => vi.unstubAllGlobals());

const today = toDayNumber("2027-01-08");
const snapshot: RateSnapshot = {
  source: "Frankfurter / ECB",
  rates: {
    USD: { referenceDate: "2027-01-07", rate: 1.2 },
    GBP: { referenceDate: "2027-01-06", rate: .8 },
    CHF: { referenceDate: "2026-12-29", rate: .9 },
  },
};

it("converts through the common EUR reference without rounding", () => {
  expect(convertIndicative(100, "USD", "GBP", snapshot, today)).toBeCloseTo(100 * .8 / 1.2, 10);
  expect(convertIndicative(120, "USD", "EUR", snapshot, today)).toBe(100);
});

it("keeps unavailable and stale comparisons unknown", () => {
  expect(convertIndicative(100, "USD", "CHF", snapshot, today)).toBeUndefined();
  expect(convertIndicative(100, "USD", "IDR", snapshot, today)).toBeUndefined();
  expect(convertIndicative(100, "EUR", "USD", null, today)).toBeUndefined();
  expect(convertIndicative(100, "USD", "USD", null, today)).toBe(100);
});

it("shows the price with its costs in the search currency, and only with a current rate", () => {
  const home = { priceNightCents: null, priceWeekCents: 21000, priceMonthCents: 70000, mandatoryCosts: "Bills",
    recurringMandatoryCost: { cents: 10000, period: "month" as const } };
  const euros = searchCurrencyFor("GBP", "EUR", snapshot, today);
  expect(approximatePrices(home, euros)).toEqual(["about €1,000"]);
  expect(approximatePrices(home, euros, "de", true)).toHaveLength(2);
  expect(searchCurrencyFor("EUR", "EUR", snapshot, today)).toBeNull();
  expect(searchCurrencyFor("CHF", "EUR", snapshot, today)).toBeNull();
  expect(approximatePrices(home, null)).toEqual([]);
});

it("prefers ECB rates and fills in the currencies the ECB doesn't publish", async () => {
  const row = (quote: string, rate: number, date = "2027-01-07") => ({ base: "EUR", quote, rate, date });
  const fetch = vi.fn(async (url: string) => Response.json(url.includes("providers=ecb")
    ? [row("GBP", .8)] : [row("GBP", .81, "2027-01-08"), row("AED", 4, "2027-01-09")]));
  vi.stubGlobal("fetch", fetch);
  const rates = await exchangeRateSnapshot();
  expect(convertIndicative(100, "EUR", "GBP", rates, today)).toBe(80);
  expect(convertIndicative(100, "EUR", "AED", rates, today)).toBe(400);
  fetch.mockRejectedValue(new Error("offline"));
  expect(await exchangeRateSnapshot()).toBeNull();
});

it("uses euros for Bulgaria, which joined in 2026", () => {
  expect(currencyFor("BG")).toBe("EUR");
});
