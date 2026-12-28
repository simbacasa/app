import { afterAll, beforeAll, expect, it } from "vitest";
import { getDb } from "@/db";
import { cleanup, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { fromDayNumber, todayInBerlin } from "../dates";
import { exploreHomes } from "../explore";
import type { GeocodeResult } from "../geo";
import { getListing, saveListing } from "../listings";
import { offerPublicArea } from "../offer-public-area";
import { listingSchema } from "../validation";

const db = hasTestDatabase ? testSql() : null;
const owner = "itest_street_host";
beforeAll(async () => { if (db) await createUser(db, owner); });
afterAll(async () => { if (db) { await cleanup(db); await db.end(); } });

it.skipIf(!hasTestDatabase)("stores only the circle around a street and keeps it through later edits", async () => {
  const day = (offset: number) => fromDayNumber(todayInBerlin() + offset);
  const circle = { lat: 52.5013, lng: 13.4207 };
  const input = listingSchema.parse({
    title: "Test home on a street", publicLocation: { city: "Berlin", country: "DE", neighbourhood: "Kreuzberg", streetArea: circle },
    priceNightCents: 4000, priceWeekCents: null, priceMonthCents: null, roomType: "whole_flat", flatmateCount: null, maxGuests: 2,
    flintaOnly: false, utilityStatus: "included", mandatoryCosts: "None", depositCents: 0, minNights: null, maxNights: null,
    blocks: [{ start: day(5), end: day(50) }], flexibleDays: [], photoKeys: [], anmeldung: false, petsAllowed: false,
    propertyDetails: { sizeSqm: 50, bedrooms: null, furnishing: null, smoking: null, floor: null, sharedLiving: null, amenities: [], aroundStreet: true },
  });
  // Only the server says that a home has a circle.
  expect(input.propertyDetails).not.toHaveProperty("aroundStreet");
  const publicLocation = { neighbourhood: "Kreuzberg", cityLat: 52.5174, cityLng: 13.3951, cityProviderId: "osm:R:62422" };
  const city = { city: "Berlin", country: "DE", publicLocation };
  const save = (geo: Partial<GeocodeResult> & { reuseStored?: true }, id?: number) =>
    getDb().transaction(tx => saveListing(input, { ...city, ...circle, ...geo }, owner, id, tx));
  const id = await save({ aroundStreet: true });
  await db!`UPDATE listings SET launch_entitled = true WHERE id = ${id}`;
  await db!`INSERT INTO listing_photos (listing_id, r2_key, sort_order, created_at) VALUES (${id}, 'tests/street.jpg', 0, ${Date.now()})`;

  const [stored] = await db!`SELECT address, private_address, lat, lng, ST_Y(location::geometry) AS y, ST_X(location::geometry) AS x FROM listings WHERE id = ${id}`;
  expect(stored).toMatchObject({ address: "Kreuzberg, Berlin", private_address: null });
  for (const value of [[stored.lat, circle.lat], [stored.y, circle.lat], [stored.lng, circle.lng], [stored.x, circle.lng]]) expect(value[0]).toBeCloseTo(value[1], 4);
  const home = (await exploreHomes()).find(row => row.id === id)!;
  expect(home.lat).toBeCloseTo(circle.lat, 4);

  await save({ aroundStreet: true, reuseStored: true }, id);
  const kept = (await getListing(id))!;
  expect(kept.propertyDetails).toMatchObject({ sizeSqm: 50, aroundStreet: true });
  expect(await offerPublicArea({ ...kept, aroundStreet: kept.propertyDetails?.aroundStreet })).toMatchObject({ radiusM: 500 });

  await save({ lat: 52.4976, lng: 13.4119, aroundStreet: false }, id);
  expect((await getListing(id))!.propertyDetails).not.toHaveProperty("aroundStreet");
});
