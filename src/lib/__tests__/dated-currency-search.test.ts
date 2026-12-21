import { beforeEach, expect, it, vi } from "vitest";
import { fromDayNumber, todayInBerlin } from "../dates";
import { runSearch } from "../search";

const { unsafe, rates } = vi.hoisted(() => ({ unsafe: vi.fn(), rates: vi.fn() }));
vi.mock("@/db", () => ({ getSql: () => ({ unsafe }) }));
vi.mock("../frankfurter-rates", () => ({ exchangeRateSnapshot: rates }));

const checkIn = todayInBerlin() + 2;
const checkOut = checkIn + 7;
const gbpOffer = {
  id: 1, title: "London flat", host_id: "fictional-host", city: "London", address: "London", currency: "GBP",
  price_night_cents: null, price_week_cents: 70000, price_month_cents: null,
  price_per_night_cents: 10000, created_at: 1, match_changed_at: 1,
};
const request = {
  checkIn, checkOut, guests: null, maxPricePerNightCents: null,
  totalBudgetCents: 95000, budgetCurrency: "EUR", roomType: null,
  flintaOnly: false, anmeldung: false, pets: false, bbox: null, near: null,
} as const;

beforeEach(() => {
  unsafe.mockReset();
  rates.mockReset();
  unsafe.mockResolvedValueOnce([gbpOffer]).mockResolvedValueOnce([])
    .mockResolvedValueOnce([{ listing_id: 1, start_day: checkIn, end_day: checkOut }])
    .mockResolvedValueOnce([]).mockResolvedValueOnce([]);
});

it("uses the dated weekly quote and cached reference rate without relabelling the asking price", async () => {
  rates.mockResolvedValue({ source: "Frankfurter / ECB",
    rates: { GBP: { referenceDate: fromDayNumber(todayInBerlin()), rate: .8 } } });
  const result = await runSearch(request);
  expect(result.exact[0]).toMatchObject({ currency: "GBP", priceWeekCents: 70000 });
  expect(rates).toHaveBeenCalledOnce();
  expect(unsafe.mock.calls[0][0]).not.toMatch(/l\.currency\s*=/);
});

it("keeps unavailable conversions out of exact and near matches used by notifications", async () => {
  rates.mockResolvedValue(null);
  const result = await runSearch(request);
  expect(result.exact).toEqual([]);
  expect(result.nearMisses).toEqual([]);
  expect(result.budgetUnknown?.[0]?.id).toBe(1);
});
