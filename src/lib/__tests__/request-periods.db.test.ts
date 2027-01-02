import { afterAll, beforeAll, expect, it } from "vitest";
import { hasTestDatabase, testSql, createUser, cleanup } from "@/test/db-fixtures";
import { getDb } from "@/db";
import { fromDayNumber, todayInBerlin } from "../dates";
import { changeSearchPeriod, getRequest, saveRequest, updateRequest } from "../requests";
import { requestPeriods } from "../request-periods";
import { withPostOwnerLock } from "../post-limits";

const db = hasTestDatabase ? testSql() : null;
const owner = "itest_request_periods";

beforeAll(async () => { if (db) await createUser(db, owner); });
afterAll(async () => { if (db) { await cleanup(db); await db.end(); } });

it.skipIf(!hasTestDatabase)("persists disjoint periods, covers part of one, and restores exactly the covered dates", async () => {
  const today = todayInBerlin();
  const day = (offset: number) => fromDayNumber(today + offset);
  const id = await saveRequest({
    checkIn: day(5), checkOut: day(15),
    requestedPeriods: [{ start: day(5), end: day(15) }, { start: day(20), end: day(30) }],
    city: "Berlin", country: "DE", cityLat: 52.52, cityLng: 13.405,
    datesFlexible: false, guests: 1, areas: [], roomType: "either", note: null,
    withPets: false, withChildren: false, maxBudgetCents: null, budgetPeriod: "month",
    needsAnmeldung: false, flintaOnly: false, swapListingId: null,
  }, owner, getDb());
  const original = requestPeriods((await getRequest(id))!);
  expect(original).toHaveLength(2);
  const covered = { startDay: today + 7, endDay: today + 9 };
  await withPostOwnerLock(owner, tx => changeSearchPeriod(id, owner, "cover", covered, tx));
  const partial = (await getRequest(id))!;
  expect(partial.status).toBe("open");
  expect(requestPeriods(partial)).toHaveLength(3);
  expect(partial.coveredPeriods).toEqual([covered]);
  await withPostOwnerLock(owner, tx => changeSearchPeriod(id, owner, "restore", covered, tx));
  expect(requestPeriods((await getRequest(id))!)).toEqual(original);
  await withPostOwnerLock(owner, tx => changeSearchPeriod(id, owner, "cover_all", null, tx));
  const complete = (await getRequest(id))!;
  expect(complete.status).toBe("found");
  expect(requestPeriods(complete)).toEqual([]);
  expect(complete.coveredPeriods).toEqual(original);
  await withPostOwnerLock(owner, tx => changeSearchPeriod(id, owner, "restore", original[0], tx));
  expect(requestPeriods((await getRequest(id))!)).toEqual([original[0]]);
});

it.skipIf(!hasTestDatabase)("keeps a total budget attached to its original dates through coverage and restoration", async () => {
  const checkIn = todayInBerlin() + 40;
  const checkOut = checkIn + 10;
  const id = await saveRequest({
    checkIn: fromDayNumber(checkIn), checkOut: fromDayNumber(checkOut),
    city: "Berlin", country: "DE", cityLat: 52.52, cityLng: 13.405,
    datesFlexible: false, guests: 1, areas: [], roomType: "either", note: null,
    withPets: false, withChildren: false, maxBudgetCents: 50001, budgetPeriod: "total",
    needsAnmeldung: false, flintaOnly: false, swapListingId: null,
  }, owner, getDb());
  const first = (await getRequest(id))!;
  expect(first).toMatchObject({ budgetStartDay: checkIn, budgetEndDay: checkOut, maxBudgetCents: 50001 });
  expect(requestPeriods(first)).toEqual([{ startDay: checkIn, endDay: checkOut }]);
  const covered = { startDay: checkIn + 2, endDay: checkIn + 4 };
  await withPostOwnerLock(owner, tx => changeSearchPeriod(id, owner, "cover", covered, tx));
  const partial = (await getRequest(id))!;
  expect(partial).toMatchObject({ budgetStartDay: checkIn, budgetEndDay: checkOut, maxBudgetCents: 50001 });
  expect(partial.coveredPeriods).toEqual([covered]);
  await withPostOwnerLock(owner, tx => changeSearchPeriod(id, owner, "restore", covered, tx));
  expect(requestPeriods((await getRequest(id))!)).toEqual(requestPeriods(first));
});

it.skipIf(!hasTestDatabase)("saves a search's own title, keeps it when an edit leaves it out and removes it when emptied", async () => {
  const input = {
    checkIn: fromDayNumber(todayInBerlin() + 60), checkOut: fromDayNumber(todayInBerlin() + 90),
    city: "Berlin", country: "DE", cityLat: 52.52, cityLng: 13.405,
    datesFlexible: false, guests: 1, areas: [], roomType: "either" as const, note: null,
    withPets: false, withChildren: false, maxBudgetCents: null, budgetPeriod: "month" as const,
    needsAnmeldung: false, flintaOnly: false, swapListingId: null,
  };
  const id = await saveRequest({ ...input, title: "Quiet summer nest" }, owner, getDb());
  await updateRequest(id, input, owner, getDb());
  expect((await getRequest(id))?.title).toBe("Quiet summer nest");
  await updateRequest(id, { ...input, title: null }, owner, getDb());
  expect((await getRequest(id))?.title).toBeNull();
});
