import { afterAll, beforeAll, expect, it } from "vitest";
import { cleanup, createListing, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { fromDayNumber, todayInBerlin } from "../dates";
import { expireListingPeriods } from "../listing-lifecycle";
import { withPostOwnerLock } from "../post-limits";
import { changeSearchPeriod, getActiveMemberSearch, getRequest, requestToSearch, saveRequest, updateRequest } from "../requests";
import { runSearch } from "../search";
import { requestSchema } from "../validation";

const db = hasTestDatabase ? testSql() : null;
const owner = "itest_flexible_seeker";
const host = "itest_flexible_host";
beforeAll(async () => {
  if (db) {
    await createUser(db, owner);
    await createUser(db, host);
  }
});
afterAll(async () => { if (db) { await cleanup(db); await db.end(); } });

it.skipIf(!hasTestDatabase)("publishes, matches and edits a flexible search, then expires it at the departure boundary", async () => {
  const today = todayInBerlin();
  const date = (offset: number) => fromDayNumber(today + offset);
  const input = requestSchema.parse({
    city: "Berlin", country: "DE", cityLat: 52.52, cityLng: 13.405, checkIn: date(1), checkOut: date(70),
    flexibleDuration: { unit: "week", desired: 2, minimum: null, maximum: null }, datesFlexible: true, areas: [],
    note: "A fortnight in Berlin", roomType: "either", guests: 1, withChildren: false, withPets: false,
    maxBudgetCents: 50_000, budgetPeriod: "total", needsAnmeldung: false, flintaOnly: false,
  });
  const id = await saveRequest(input, owner);
  await db!`UPDATE housing_requests SET launch_entitled=true WHERE id=${id}`;
  expect((await getActiveMemberSearch(id))?.flexibleDuration).toEqual(input.flexibleDuration);
  const stored = (await getRequest(id))!;
  expect(stored.checkIn).toBe(today + 1);
  expect(stored.checkOut).toBe(today + 70);

  const offer = await createListing(db!, host, "published");
  await db!`UPDATE listings SET launch_entitled=true, max_guests=2 WHERE id=${offer}`;
  const result = await runSearch({ ...requestToSearch(stored), candidateListingId: offer });
  expect(result.exact[0]?.matchingStay).toEqual({ checkIn: today + 10, checkOut: today + 24 });
  await db!`UPDATE listings SET one_time_mandatory_cost_cents = 10000 WHERE id = ${offer}`;
  expect((await runSearch({ ...requestToSearch(stored), candidateListingId: offer })).nearMisses).toHaveLength(1);
  await db!`UPDATE listings SET one_time_mandatory_cost_cents = NULL, mandatory_costs = 'Electricity billed separately' WHERE id = ${offer}`;
  expect((await runSearch({ ...requestToSearch(stored), candidateListingId: offer })).budgetUnknown).toHaveLength(1);
  await db!`DELETE FROM availability_blocks WHERE listing_id=${offer}`;
  await db!`INSERT INTO availability_blocks (listing_id, start_day, end_day) VALUES
    (${offer}, ${today + 10}, ${today + 20}), (${offer}, ${today + 21}, ${today + 34})`;
  expect((await runSearch({ ...requestToSearch(stored), candidateListingId: offer })).exact).toHaveLength(0);

  const edited = { ...input, checkOut: date(85), flexibleDuration: { unit: "night" as const, desired: 12, minimum: 10, maximum: 14 } };
  expect(await updateRequest(id, edited, owner)).toBe(true);
  expect((await getRequest(id))?.flexibleDuration).toEqual(edited.flexibleDuration);
  expect((await expireListingPeriods(today + 84)).some(row => row.kind === "search" && row.id === id)).toBe(false);
  expect((await expireListingPeriods(today + 85)).some(row => row.kind === "search" && row.id === id)).toBe(true);
  expect((await getRequest(id))?.status).toBe("expired");
  expect(await updateRequest(id, { ...edited, checkOut: date(100) }, owner)).toBe(true);
  expect((await getActiveMemberSearch(id))?.checkOut).toBe(today + 100);
  await withPostOwnerLock(owner, tx => changeSearchPeriod(id, owner, "cover_all", null, tx));
  expect((await getRequest(id))?.status).toBe("found");
  expect(await updateRequest(id, { ...edited, checkOut: date(100) }, owner)).toBe(true);
  expect((await getRequest(id))?.coveredPeriods).toEqual([]);
});
