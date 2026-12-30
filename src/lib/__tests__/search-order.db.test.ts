import { afterAll, beforeAll, expect, it } from "vitest";
import { cleanup, createListing, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { todayInBerlin } from "../dates";
import type { HousingRequest } from "../requests";
import { runOpenEndedSearch, runSearch } from "../search";

const db = hasTestDatabase ? testSql() : null;
const host = "itest_order_host";
const today = todayInBerlin();
beforeAll(async () => { if (db) await createUser(db, host); });
afterAll(async () => { if (db) { await cleanup(db); await db.end(); } });

/** Homes at these monthly prices, posted in this order. */
async function homes(prices: number[], openEnded: boolean) {
  const byId = new Map<number, number>();
  for (const price of prices) {
    const id = await createListing(db!, host, "published");
    await db!`UPDATE listings SET launch_entitled=true, max_guests=2, currency='EUR', price_night_cents=NULL, price_week_cents=NULL,
      price_month_cents=${price * 100}, price_per_night_cents=${Math.round(price * 100 / 30)}, mandatory_costs='None', utility_status='included',
      min_nights=NULL, max_nights=NULL, open_ended_start_day=${openEnded ? today + 1 : null} WHERE id=${id}`;
    await db!`DELETE FROM availability_blocks WHERE listing_id=${id}`;
    if (!openEnded) await db!`INSERT INTO availability_blocks (listing_id, start_day, end_day) VALUES (${id}, ${today + 5}, ${today + 60})`;
    byId.set(id, price);
  }
  return (rows: { id: number }[]) => rows.flatMap(row => byId.get(row.id) ?? []);
}

it.skipIf(!hasTestDatabase)("shows the cheapest fitting home first in a flexible search", async () => {
  const pricesOf = await homes([800, 600, 700], false);
  const result = await runSearch({ checkIn: today + 1, checkOut: today + 70, flexibleDuration: { unit: "month", desired: 1, minimum: null, maximum: null },
    flexibleBudgetCents: 90000, budgetPeriod: "month", budgetCurrency: "EUR", guests: 1, maxPricePerNightCents: null, roomType: null,
    flintaOnly: false, anmeldung: false, pets: false, bbox: null, near: null });
  expect(pricesOf(result.exact)).toEqual([600, 700, 800]);
});

it.skipIf(!hasTestDatabase)("shows fitting homes before dearer ones in an open-ended search", async () => {
  const pricesOf = await homes([1000, 850, 950, 700], true);
  const request = { checkIn: today + 5, checkOut: null, openEndedMinimumNights: 30, datesFlexible: true, city: "Berlin", country: "DE",
    cityLat: 52.52, cityLng: 13.405, roomType: "either", guests: 1, areas: [], maxBudgetCents: 90000, budgetPeriod: "month",
    currency: "EUR", seekerId: "itest_nobody" } as unknown as HousingRequest;
  expect(pricesOf(await runOpenEndedSearch(request))).toEqual([700, 850, 950, 1000]);
});
