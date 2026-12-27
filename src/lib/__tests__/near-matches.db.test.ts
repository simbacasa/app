import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cleanup, createListing, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { runSearch } from "../search";
import { todayInBerlin } from "../dates";

describe.skipIf(!hasTestDatabase)("close matches, best fit first", () => {
  const sql = testSql();
  const checkIn = todayInBerlin() + 60;
  const always: [number, number] = [checkIn - 30, checkIn + 400];

  async function home(city: string, title: string, nightCents: number, [start, end]: [number, number]) {
    const id = await createListing(sql, "itest_near_host", "published", title);
    await sql`UPDATE listings SET city = ${city}, max_guests = 2, launch_entitled = true, utility_status = 'included',
      price_night_cents = ${nightCents}, price_per_night_cents = ${nightCents} WHERE id = ${id}`;
    await sql`UPDATE availability_blocks SET start_day = ${start}, end_day = ${end} WHERE listing_id = ${id}`;
  }
  const search = async (city: string, nights: number) => (await runSearch({
    checkIn, checkOut: checkIn + nights, guests: null, maxPricePerNightCents: 5000, budgetCurrency: "EUR",
    budgetPeriod: "night", budgetPeriodNights: 1, roomType: null, flintaOnly: false, anmeldung: false, pets: false,
    bbox: null, near: null, scope: { city, districts: [] },
  })).nearMisses.map((l) => l.title);

  beforeAll(async () => { await cleanup(sql); await createUser(sql, "itest_near_host"); });
  afterAll(async () => { await cleanup(sql); await sql.end(); });

  it("orders by free nights and price, and leaves out homes far over budget", async () => {
    const city = "Itest Nearstadt";
    await home(city, "free after the stay", 4000, [checkIn + 17, checkIn + 60]);
    await home(city, "9 of 14 nights", 4000, [checkIn, checkIn + 9]);
    await home(city, "EUR 600", 60000, always);
    await home(city, "EUR 63", 6300, always);
    await home(city, "EUR 62.50", 6250, always);
    await home(city, "EUR 52", 5200, always);
    await home(city, "12 of 14 nights", 4000, [checkIn, checkIn + 12]);
    expect(await search(city, 14)).toEqual(["EUR 52", "12 of 14 nights", "EUR 62.50", "9 of 14 nights", "free after the stay"]);
  });

  it("keeps the closest homes when more than 20 are close, also for long stays", async () => {
    const city = "Itest Langstadt";
    for (let i = 0; i < 21; i++) await home(city, `EUR 60 no. ${i}`, 6000, always);
    await home(city, "170 of 184 nights", 4000, [checkIn, checkIn + 170]);
    await home(city, "EUR 51", 5100, always);
    const found = await search(city, 184);
    expect(found).toHaveLength(20);
    expect(found.slice(0, 2)).toEqual(["EUR 51", "170 of 184 nights"]);
  });

  it("shows a home that is free for most of a long stay", async () => {
    const city = "Itest Halbstadt";
    await home(city, "139 of 184 nights", 4000, [checkIn, checkIn + 139]);
    expect(await search(city, 184)).toEqual(["139 of 184 nights"]);
  });
});
