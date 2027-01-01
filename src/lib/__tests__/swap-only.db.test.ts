import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getDb } from "@/db";
import { cleanup, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { accommodationQuote, formatAdvertisedPrice } from "../accommodation-cost";
import { listingPostText } from "../bot";
import { fromDayNumber, todayInBerlin } from "../dates";
import { exploreHomes } from "../explore";
import { expireListingPeriods } from "../listing-lifecycle";
import { getListing, saveListing } from "../listings";
import { datesToAgree } from "../open-ended-availability";
import { runOpenEndedSearch, runSearch } from "../search";
import { listingSchema } from "../validation";
import type { HousingRequest } from "../requests";

const host = "itest_swap_host";
const city = "Itest Tauschstadt";
const today = todayInBerlin();
const geo = { city, country: "DE", lat: 52.52, lng: 13.405 };
const input = {
  title: "Flat with a cat", publicLocation: { city, country: "DE", neighbourhood: null },
  swapOnly: true, swapDestination: "Lisbon", openEndedStart: fromDayNumber(today), blocks: [] as { start: string; end: string }[],
  // Left over in the form from before the member chose a swap.
  priceNightCents: null, priceWeekCents: null, priceMonthCents: 90000, depositCents: 50000, utilityStatus: "not_included",
  hasAdditionalMandatoryCosts: false, roomType: "whole_flat", flatmateCount: null, maxGuests: 2, flintaOnly: false,
  minNights: null, maxNights: null, flexibleDays: [], photoKeys: [],
  propertyDetails: { sizeSqm: null, bedrooms: null, furnishing: null, smoking: null, floor: null, sharedLiving: null, amenities: [], care: ["cat", "pet"], animal: "Rabbits <3" },
};

describe.skipIf(!hasTestDatabase)("homes offered only as a swap", () => {
  const sql = testSql();
  let agreed: number, dated: number;
  const save = async (data: object) => {
    const id = await getDb().transaction(tx => saveListing(listingSchema.parse(data), geo, host, undefined, tx));
    await sql`UPDATE listings SET launch_entitled = true WHERE id = ${id}`;
    return id;
  };
  beforeAll(async () => {
    await cleanup(sql);
    await createUser(sql, host);
    agreed = await save(input);
    dated = await save({ ...input, title: "Dated swap", openEndedStart: null, propertyDetails: null,
      blocks: [{ start: fromDayNumber(today + 10), end: fromDayNumber(today + 40) }] });
  });
  afterAll(async () => { await cleanup(sql); await sql.end(); });

  const params = {
    checkIn: today + 12, checkOut: today + 26, guests: 1, maxPricePerNightCents: null as number | null, roomType: null,
    flintaOnly: false, anmeldung: false, pets: false, bbox: null, near: null, scope: { city, districts: [] },
  };
  const found = async (extra: object) => (await runSearch({ ...params, ...extra })).exact.map(home => home.id).sort();

  it("keeps no money and can leave the dates open", async () => {
    const home = (await getListing(agreed))!;
    expect(home).toMatchObject({ swapOnly: true, priceMonthCents: null, depositCents: 0, utilityStatus: null, mandatoryCosts: null, openEndedStartDay: today });
    expect(datesToAgree(home)).toBe(true);
    expect(datesToAgree((await getListing(dated))!)).toBe(false);
    expect(formatAdvertisedPrice(home, home.currency)).toBe("Only as a swap");
    expect(accommodationQuote(home, { checkIn: today + 1, checkOut: today + 8 })).toBeNull();
    expect((await exploreHomes()).filter(({ city: name }) => name === city)).toHaveLength(2);
  });

  it("is found by people who look for a swap, whatever their budget, and never by others", async () => {
    expect(await found({})).toEqual([]);
    expect(await found({ swapOnly: true })).toEqual([agreed, dated]);
    expect(await found({ includeSwapOnly: true, maxPricePerNightCents: 1000, budgetCurrency: "EUR", budgetPeriod: "night", budgetPeriodNights: 1 })).toEqual([agreed, dated]);
    expect(await found({ includeSwapOnly: true, flexibleDuration: { unit: "week", desired: 1, minimum: null, maximum: null }, flexibleBudgetCents: 10000, budgetCurrency: "EUR" })).toEqual([agreed, dated]);
    const request = { seekerId: "someone", checkIn: today + 5, checkOut: null, datesFlexible: false, guests: 1, roomType: "either", areas: [],
      cityLat: geo.lat, cityLng: geo.lng, maxBudgetCents: 10000, budgetPeriod: "month", currency: "EUR", openEndedMinimumNights: null, swapListingId: null } as unknown as HousingRequest;
    expect((await runOpenEndedSearch(request)).some(home => home.id === agreed)).toBe(false);
    expect((await runOpenEndedSearch({ ...request, swapListingId: 1 })).find(home => home.id === agreed)).toMatchObject({ budgetFit: "fits" });
  });

  it("finds homes with a cat", async () => {
    const preferences = { furnished: false, utilities: false, amenities: [] };
    expect(await found({ swapOnly: true, preferences: { ...preferences, care: ["cat"] } })).toEqual([agreed]);
    expect(await found({ swapOnly: true, preferences: { ...preferences, care: ["cat", "plants"] } })).toEqual([]);
    expect(await found({ swapOnly: true, preferences: { ...preferences, care: ["cat", "dog"] } })).toEqual([agreed]);
    expect(await found({ swapOnly: true, preferences: { ...preferences, care: ["dog", "pet"] } })).toEqual([agreed]);
    expect(await found({ swapOnly: true, preferences: { ...preferences, care: ["dog"] } })).toEqual([]);
  });

  it("says what it is in the group post and stays online without dates", async () => {
    const text = await listingPostText(agreed, getDb());
    expect(text).toContain("🔁 Only as a swap: Lisbon");
    expect(text).toContain("Dates to be agreed");
    expect(text).toContain("Comes with a cat · Comes with rabbits &lt;3");
    expect(text).not.toMatch(/€|Free:/);
    await expireListingPeriods(today + 100);
    expect(await getListing(agreed)).toMatchObject({ status: "published" });
    expect(await getListing(dated)).toMatchObject({ status: "archived" });
  });

  it("needs a place to swap to, and a price when it isn't only a swap", () => {
    expect(listingSchema.safeParse({ ...input, swapDestination: null }).success).toBe(false);
    expect(listingSchema.safeParse({ ...input, swapOnly: false, priceMonthCents: null }).success).toBe(false);
  });
});
