import { afterAll, beforeAll, expect, it } from "vitest";
import { getDb } from "@/db";
import { cleanup, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { fromDayNumber, todayInBerlin } from "../dates";
import { expireListingPeriods } from "../listing-lifecycle";
import { getListing, saveListing, setListingStatus } from "../listings";
import { getActiveMemberSearch, getRequest, requestToSearch, saveRequest, setRequestStatus, updateRequest } from "../requests";
import { runOpenEndedSearch, runSearch } from "../search";
import { listingSchema, requestSchema } from "../validation";
import { listMemberSearches } from "../requests";
import { exploreHomes } from "../explore";

const db = hasTestDatabase ? testSql() : null;
const owner = "itest_open_host";
const seeker = "itest_open_seeker";
beforeAll(async () => { if (db) { await createUser(db, owner); await createUser(db, seeker); } });
afterAll(async () => { if (db) { await cleanup(db); await db.end(); } });

it.skipIf(!hasTestDatabase)("persists unbounded dates, matches real stays and preserves expiry and republication", async () => {
  const today = todayInBerlin();
  const day = (offset: number) => fromDayNumber(today + offset);
  const city = { city: "Berlin", country: "DE", lat: 52.52, lng: 13.405 };
  const location = { city: city.city, country: city.country, neighbourhood: null };
  const offer = listingSchema.parse({
    title: "Test home available indefinitely", publicLocation: location, openEndedStart: day(10),
    priceNightCents: 4000, priceWeekCents: null, priceMonthCents: 85000, roomType: "whole_flat",
    flatmateCount: null, maxGuests: 2, flintaOnly: false, utilityStatus: "not_included",
    mandatoryCosts: "Electricity outside rent", recurringMandatoryCost: { cents: 10000, period: "month" },
    oneTimeMandatoryCostCents: 2000, depositCents: 50000, minNights: 14, maxNights: null,
    blocks: [], flexibleDays: [], photoKeys: [],
  });
  const input = {
    checkIn: day(8), checkOut: null, openEndedMinimumNights: 30, datesFlexible: true, city: city.city,
    country: city.country, cityLat: city.lat, cityLng: city.lng, roomType: "whole_flat", guests: 1, areas: [],
    note: null, withChildren: false, withPets: false, flintaOnly: false, needsAnmeldung: false,
    maxBudgetCents: 100000, budgetPeriod: "month", currency: "EUR", swapListingId: null,
  };
  const request = requestSchema.parse(input);
  const offerId = await getDb().transaction(tx => saveListing(offer, city, owner, undefined, tx));
  const searchId = await saveRequest(request, seeker, getDb());
  await db!`UPDATE listings SET launch_entitled=true WHERE id=${offerId}`;
  await db!`UPDATE housing_requests SET launch_entitled=true WHERE id=${searchId}`;
  await db!`INSERT INTO listing_photos (listing_id, r2_key, sort_order, created_at)
    VALUES (${offerId}, 'tests/open-ended-cover.jpg', 0, ${Date.now()})`;
  expect(await getListing(offerId)).toMatchObject({ openEndedStartDay: today + 10, blocks: [] });
  const open = (await getRequest(searchId))!;
  expect(open).toMatchObject({ checkIn: today + 8, checkOut: null, openEndedMinimumNights: 30, requestedPeriods: [] });
  expect((await listMemberSearches({ location: "city:Berlin", limit: 50 })).some(row => row.request.id === searchId)).toBe(true);
  expect((await exploreHomes()).some(row => row.id === offerId && row.openEndedStartDay === today + 10)).toBe(true);
  expect((await runOpenEndedSearch(open)).find(row => row.id === offerId)).toMatchObject({
    startDay: today + 10, minimumNights: 30, budgetFit: "fits",
  });
  const fixed = { ...open, checkIn: today + 12, checkOut: today + 32, budgetPeriod: null, maxBudgetCents: null };
  expect((await runSearch({ ...requestToSearch(fixed), candidateListingId: offerId })).exact).toHaveLength(1);
  expect((await runSearch({ ...requestToSearch({ ...fixed, checkOut: today + 17 }), candidateListingId: offerId })).exact).toHaveLength(0);
  const flexible = { ...fixed, checkIn: today + 4, checkOut: today + 48,
    flexibleDuration: { unit: "week" as const, desired: 3, minimum: null, maximum: null } };
  expect((await runSearch({ ...requestToSearch(flexible), candidateListingId: offerId })).exact[0].matchingStay)
    .toEqual({ checkIn: today + 10, checkOut: today + 31 });

  await expireListingPeriods(today + 3650);
  expect((await getListing(offerId))?.status).toBe("published");
  expect((await getActiveMemberSearch(searchId))?.status).toBe("open");
  await setListingStatus(offerId, owner, "paused");
  await setRequestStatus(searchId, seeker, "paused");
  expect((await runOpenEndedSearch(open)).some(row => row.id === offerId)).toBe(false);
  expect(await getActiveMemberSearch(searchId)).toBeNull();

  const finite = { ...offer, openEndedStart: null, blocks: [{ start: day(15), end: day(50) }] };
  await getDb().transaction(tx => saveListing(finite, city, owner, offerId, tx));
  await updateRequest(searchId, requestSchema.parse({ ...input, checkOut: day(52), openEndedMinimumNights: null }), seeker);
  expect((await getRequest(searchId))?.checkOut).toBe(today + 52);
  expect((await getListing(offerId))?.openEndedStartDay).toBeNull();
  await expireListingPeriods(today + 51);
  expect((await getListing(offerId))?.status).toBe("archived");
  await getDb().transaction(tx => saveListing(offer, city, owner, offerId, tx));
  await updateRequest(searchId, request, seeker);
  expect((await getActiveMemberSearch(searchId))?.checkOut).toBeNull();
  expect((await runOpenEndedSearch(open)).some(row => row.id === offerId)).toBe(true);
});
