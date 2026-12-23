import { expect, it } from "vitest";
import { accommodationQuote } from "../accommodation-cost";
import { addMonths, budgetPerNight, type PricePeriod } from "../pricing";
import { mergeBlocks } from "../blocks";
import { toDayNumber, todayInBerlin } from "../dates";
import { bestHomeFit } from "../detail-fit";
import { flexibleStays, stayLengthEnd, type FlexibleDuration } from "../flexible-search";

type Block = { startDay: number; endDay: number };

/** Every start and end day, as the search used to do it: the answer the shorter list must agree with. */
function allStays(window: Block, duration: FlexibleDuration, blocks: Block[], minNights: number, maxNights: number) {
  const stays: Block[] = [];
  for (const block of mergeBlocks(blocks)) {
    const last = Math.min(window.endDay, block.endDay);
    for (let startDay = Math.max(window.startDay, block.startDay); startDay < last; startDay++) {
      const end = (amount: number) => stayLengthEnd(startDay, { amount, unit: duration.unit });
      const maximum = Math.min(last, end(duration.maximum ?? duration.desired), startDay + maxNights);
      for (let endDay = Math.max(end(duration.minimum ?? duration.desired), startDay + minNights); endDay <= maximum; endDay++) stays.push({ startDay, endDay });
    }
  }
  return stays;
}

function seeded(seed: number) {
  const next = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  return { int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)), chance: (p: number) => next() < p };
}

it("finds the same matches and the same closest price as checking every day", () => {
  const random = seeded(7);
  const base = toDayNumber("2030-01-01");
  const outcomes = { fits: 0, over: 0, tentative: 0 };
  for (let round = 0; round < 120; round++) {
    const from = base + random.int(0, 400);
    const window = { startDay: from, endDay: from + random.int(40, 150) };
    const blockStart = from + random.int(-10, 30);
    const blocks = [{ startDay: blockStart, endDay: blockStart + random.int(20, 140) }];
    const unit = (["night", "week", "month"] as const)[random.int(0, 2)];
    const scale = { night: 20, week: 3, month: 1 }[unit];
    const minimum = random.int(1, scale), desired = minimum + random.int(0, scale), maximum = desired + random.int(0, scale);
    const duration = { unit, minimum, desired, maximum };
    const kinds = random.int(1, 7);
    const offer = {
      priceNightCents: kinds & 1 ? random.int(2500, 6000) : null,
      priceWeekCents: kinds & 2 ? random.int(15000, 35000) : null,
      priceMonthCents: kinds & 4 ? random.int(60000, 130000) : null,
      recurringMandatoryCost: random.chance(0.5) ? { cents: random.int(500, 15000), period: (["night", "week", "month"] as const)[random.int(0, 2)] } : null,
      oneTimeMandatoryCostCents: random.chance(0.3) ? random.int(1000, 20000) : null,
      minNights: random.int(1, 20), maxNights: random.int(25, 120),
      tentativeDays: random.chance(0.4) ? Array.from({ length: random.int(1, 6) }, () => blockStart + random.int(0, 100)) : [],
    };
    const budgetPeriod = (["night", "week", "month", "total"] as const)[random.int(0, 3)];
    const budget = { night: random.int(2500, 6000), week: random.int(15000, 40000), month: random.int(60000, 150000), total: random.int(60000, 300000) }[budgetPeriod];
    // How far above the budget a stay is per night; zero or less fits.
    const over = ({ startDay, endDay }: Block) => {
      const span = { checkIn: startDay, checkOut: endDay }, nights = endDay - startDay;
      const limit = budgetPeriod === "total" ? budget / nights : budgetPerNight(budget, budgetPeriod as PricePeriod, span);
      return accommodationQuote(offer, span)!.totalCents / nights - limit;
    };
    const certain = ({ startDay, endDay }: Block) => !offer.tentativeDays.some(day => day >= startDay && day < endDay);
    const full = allStays(window, duration, blocks, offer.minNights, offer.maxNights);
    const short = [...flexibleStays(window, duration, blocks, offer)];
    expect(short.length > 0, `round ${round}`).toBe(full.length > 0);
    if (!full.length) continue;
    const known = new Set(full.map(stay => `${stay.startDay}-${stay.endDay}`));
    expect(short.every(stay => known.has(`${stay.startDay}-${stay.endDay}`)), `round ${round}`).toBe(true);
    const closest = (stays: Block[]) => stays.reduce((best, stay) => Math.min(best, over(stay)), Infinity);
    expect(closest(short), `round ${round}`).toBeCloseTo(closest(full), 6);
    const fits = (stays: Block[]) => stays.some(stay => certain(stay) && over(stay) <= 1e-6);
    expect(fits(short), `round ${round}`).toBe(fits(full));
    outcomes[closest(full) <= 0 ? "fits" : "over"]++;
    if (offer.tentativeDays.length) outcomes.tentative++;
  }
  // The rounds must cover both answers, or the comparison proves nothing.
  expect(Math.min(...Object.values(outcomes))).toBeGreaterThan(20);
});

it("checks a year-long window in a few hundred stays instead of tens of thousands", () => {
  const start = todayInBerlin() + 5;
  const window = { startDay: start, endDay: start + 365 };
  const duration = { unit: "month" as const, desired: 2, minimum: 1, maximum: 3 };
  const count = [...flexibleStays(window, duration, [window], { priceWeekCents: null })].length;
  expect(count).toBeGreaterThan(20);
  expect(count).toBeLessThan(1500);
  expect([...flexibleStays({ startDay: start, endDay: start + 36_500 }, { unit: "week", desired: 5, minimum: 1, maximum: 5000 },
    [{ startDay: start, endDay: start + 36_500 }], { priceWeekCents: 20000 })].length).toBeLessThanOrEqual(20_001);
});

it("still scores a home that never meets the budget", () => {
  const start = todayInBerlin() + 5;
  const window = { startDay: start, endDay: start + 365 };
  const home = { city: "Berlin", title: "Flat", blocks: [window], minNights: null, maxNights: null, maxGuests: 2, currency: "EUR",
    priceNightCents: null, priceWeekCents: null, priceMonthCents: 100_000, recurringMandatoryCost: { cents: 20_000, period: "month" as const },
    roomType: "whole_flat" as const, anmeldung: true, petsAllowed: true, flintaOnly: false };
  const search = (maxBudgetCents: number) => ({ city: "Berlin", checkIn: window.startDay, checkOut: window.endDay, guests: 1, currency: "EUR",
    flexibleDuration: { unit: "month" as const, desired: 2, minimum: 1, maximum: 3 }, maxBudgetCents, budgetPeriod: "month" as const,
    needsAnmeldung: false, withPets: false, flintaOnly: false });
  expect(bestHomeFit(home, [search(120_000)])?.fit.percent).toBe(100);
  // The rent alone would fit €1,100; with the €200 costs it doesn't.
  expect(bestHomeFit(home, [search(110_000)])?.fit.percent).toBeLessThan(100);
  expect(addMonths(start, 1)).toBeGreaterThan(start);
});
