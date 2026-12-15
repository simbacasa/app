import { afterAll, beforeAll, expect, it } from "vitest";
import { cleanup, createListing, createRequest, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { todayInBerlin } from "../dates";
import { expireListingPeriods } from "../listing-lifecycle";
import { getRequest, getActiveMemberSearch } from "../requests";
import { getListing } from "../listings";

const db = hasTestDatabase ? testSql() : null;
const owner = "itest_listing_lifecycle";
beforeAll(async () => { if (db) await createUser(db, owner); });
afterAll(async () => { if (db) { await cleanup(db); await db.end(); } });

it.skipIf(!hasTestDatabase)("removes elapsed dates without changing a remaining period, reconfirmation, or covered history", async () => {
  const sql = db!;
  const today = todayInBerlin();
  const elapsed = { startDay: today - 10, endDay: today };
  const future = { startDay: today + 10, endDay: today + 40 };
  const covered = { startDay: today + 1, endDay: today + 3 };

  const [offer, finishedOffer, search, finishedSearch] = await Promise.all([
    createListing(sql, owner, "paused"), createListing(sql, owner, "published"),
    createRequest(sql, owner, "open"), createRequest(sql, owner, "open"),
  ]);
  const longTerm = { startDay: today + 10, endDay: today + 36525 };
  await sql`UPDATE availability_blocks SET start_day=${longTerm.startDay}, end_day=${longTerm.endDay} WHERE listing_id=${offer}`;
  await sql`INSERT INTO availability_blocks (listing_id, start_day, end_day) VALUES (${offer}, ${elapsed.startDay}, ${elapsed.endDay})`;
  await sql`UPDATE listings SET paused_reason='confirmation' WHERE id=${offer}`;
  await sql`UPDATE availability_blocks SET start_day=${elapsed.startDay}, end_day=${elapsed.endDay} WHERE listing_id=${finishedOffer}`;
  await sql`UPDATE housing_requests SET requested_periods=${sql.json([elapsed, future])}, covered_periods=${sql.json([covered])},
    check_in=${future.startDay}, check_out=${future.endDay} WHERE id=${search}`;
  await sql`UPDATE housing_requests SET requested_periods=${sql.json([elapsed])},
    check_in=${elapsed.startDay}, check_out=${elapsed.endDay} WHERE id=${finishedSearch}`;

  expect(await getActiveMemberSearch(finishedSearch)).toBeNull();
  expect((await expireListingPeriods(today)).filter(post => post.owner === owner)).toHaveLength(4);
  expect(await getListing(offer)).toMatchObject({ status: "paused", pausedReason: "confirmation", blocks: [longTerm] });
  expect(await getListing(finishedOffer)).toMatchObject({ status: "archived", blocks: [] });
  expect(await getRequest(search)).toMatchObject({ status: "open", requestedPeriods: [future], coveredPeriods: [covered] });
  expect(await getRequest(finishedSearch)).toMatchObject({ status: "expired", requestedPeriods: [] });
  expect((await expireListingPeriods(today)).filter(post => post.owner === owner)).toEqual([]);
});
