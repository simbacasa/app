import { afterAll, beforeAll, expect, it } from "vitest";
import { cleanup, createListing, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { getListing } from "../listings";

const db = hasTestDatabase ? testSql() : null;
const owner = "itest_listing_relational";

beforeAll(async () => { if (db) await createUser(db, owner); });
afterAll(async () => { if (db) { await cleanup(db); await db.end(); } });

it.skipIf(!hasTestDatabase)("round-trips an original fixed quote through old and new storage", async () => {
  const id = await createListing(db!, owner);
  const oldQuote = { cents: 80001, startDay: 21001, endDay: 21017 };
  await db!`UPDATE listings SET fixed_stay_price = ${db!.json(oldQuote)}, price_night_cents = NULL WHERE id = ${id}`;
  expect((await getListing(id))!.fixedStayPrice).toEqual(oldQuote);
  await db!`UPDATE listings SET fixed_stay_cents = 70002 WHERE id = ${id}`;
  const [stored] = await db!`SELECT fixed_stay_price FROM listings WHERE id = ${id}`;
  expect(stored.fixed_stay_price).toEqual({ ...oldQuote, cents: 70002 });
  await expect(db!`UPDATE listings SET price_night_cents = 5000 WHERE id = ${id}`).rejects.toMatchObject({ code: "23514" });
  await expect(db!`UPDATE listings SET fixed_stay_end_day = NULL WHERE id = ${id}`).rejects.toMatchObject({ code: "23514" });
});

it.skipIf(!hasTestDatabase)("preserves legacy amenities without inferring step-free access or absence", async () => {
  const id = await createListing(db!, owner);
  const propertyDetails = { furnishing: "Furnished", amenities: ["wifi", "accessibleEntrance", "balcony"] };
  await db!`UPDATE listings SET property_details = ${db!.json(propertyDetails)}, utilities_included = true WHERE id = ${id}`;
  let listing = (await getListing(id))!;
  expect(listing.utilityStatus).toBe("included");
  expect(listing.propertyDetails).toMatchObject({
    furnishing: "Furnished", featureFlags: { wifi: true, workspace: null, elevator: null, stepFreeEntrance: null },
  });
  expect(listing.propertyDetails!.amenities).toEqual(expect.arrayContaining(["wifi", "accessibleEntrance", "balcony"]));
  await db!`UPDATE listings SET utility_status = 'partly_included', property_details = ${db!.json({
    ...propertyDetails, featureFlags: { wifi: false, stepFreeEntrance: true },
  })} WHERE id = ${id}`;
  listing = (await getListing(id))!;
  expect(listing.utilityStatus).toBe("partly_included");
  expect(listing.propertyDetails!.featureFlags).toMatchObject({ wifi: false, stepFreeEntrance: true });
  expect(listing.propertyDetails!.amenities).not.toContain("wifi");
  expect(listing.propertyDetails!.amenities).toContain("stepFreeEntrance");
});
