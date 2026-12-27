/**
 * Proves the exact-match SQL and isExactMatch() agree.
 *
 * These are two implementations of the same rule, and they are the likeliest
 * thing in this codebase to drift apart. A divergence would silently return
 * wrong search results with nothing failing. This runs both over a fixture
 * matrix against a real Postgres database and fails on any disagreement.
 *
 * Needs DATABASE_URL, supplied from .env.local by vitest.parity.config.mts.
 * Skips itself when it is missing rather than failing.
 *
 * Watch the summary line: vitest reports a failing beforeAll as "skipped", so a
 * skip can mean the fixtures failed to load rather than that the database was
 * absent. Read the full output before concluding it was the environment.
 *
 * The fixtures use ids 9001+ so they cannot collide with seeded development
 * data, and only those rows are cleared afterwards.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import postgres from "postgres";
import { todayInBerlin, toDayNumber } from "../dates";
import { acceptsFixedStay, type FixedStayPrice } from "../pricing";
import { isExactMatch, type HostTerms } from "../matching";
import { exactMatchQuery, type SearchParams } from "../search-query";
import { insideExploreRadius } from "../explore-radius";
import { noticeboardNeighbourhood } from "../noticeboard-search";

const offset = todayInBerlin() + 40 - toDayNumber("2026-03-01");
const d = (date: string) => toDayNumber(date) + offset;
const connectionString = process.env.DATABASE_URL;
const hasDatabase = Boolean(connectionString);

const db = hasDatabase ? postgres(connectionString!, { prepare: false }) : null;

async function sql(command: string): Promise<Record<string, unknown>[]> {
  return (await db!.unsafe(command)) as unknown as Record<string, unknown>[];
}

async function run(query: string, binds: unknown[]): Promise<Record<string, unknown>[]> {
  return (await db!.unsafe(query, binds as never[])) as unknown as Record<string, unknown>[];
}

interface Fixture {
  id: number;
  blocks: [string, string][];
  min: number | null;
  max: number | null;
  guests: number;
  price: number;
  fixed?: FixedStayPrice;
}

/**
 * One listing per interesting host configuration.
 * Ids start at 9001 so they cannot collide with seeded development data —
 * this test shares the local database with whatever else is in it.
 */
const FIXTURES: Fixture[] = [
  { id: 9001, blocks: [["2026-03-01", "2026-04-01"]], min: null, max: null, guests: 4, price: 5000 },
  { id: 9002,  blocks: [["2026-03-01", "2026-03-21"]], min: null, max: null, guests: 4, price: 5000 },
  { id: 9003,  blocks: [["2026-03-01", "2026-04-01"]], min: 14,   max: null, guests: 4, price: 5000 },
  { id: 9004,  blocks: [["2026-03-01", "2026-04-01"]], min: null, max: 10,   guests: 4, price: 5000 },
  { id: 9005,  blocks: [["2026-03-01", "2026-04-01"]], min: 7,    max: 21,   guests: 4, price: 5000 },
  { id: 9006,  blocks: [["2026-03-01", "2026-03-08"], ["2026-03-15", "2026-04-05"]], min: null, max: null, guests: 4, price: 5000 },
  // Adjacent-but-unmerged: must NOT satisfy a stay spanning the seam.
  { id: 9007,  blocks: [["2026-03-01", "2026-03-15"], ["2026-03-15", "2026-04-01"]], min: null, max: null, guests: 4, price: 5000 },
  { id: 9008,  blocks: [["2026-02-01", "2026-03-01"]], min: null, max: null, guests: 4, price: 5000 },
  { id: 9009,  blocks: [["2026-03-01", "2026-04-01"]], min: null, max: null, guests: 1, price: 5000 },
  { id: 9010, blocks: [["2026-03-01", "2026-04-01"]], min: null, max: null, guests: 4, price: 12000 },
  { id: 9011, blocks: [["2026-03-01", "2026-03-21"]], min: null, max: null, guests: 4, price: 5000,
    fixed: { startDay: d("2026-03-01"), endDay: d("2026-03-21"), cents: 100000 } },
];

const STAYS: [string, string][] = [
  ["2026-03-01", "2026-03-21"], ["2026-03-05", "2026-03-12"], ["2026-03-01", "2026-03-02"],
  ["2026-02-25", "2026-03-10"], ["2026-03-25", "2026-04-10"], ["2026-03-10", "2026-03-20"],
  ["2026-03-01", "2026-04-01"], ["2026-03-16", "2026-04-01"], ["2026-03-09", "2026-03-14"],
];

const SEARCHES: (SearchParams & { label: string })[] = STAYS.flatMap(([ci, co]) =>
  [1, 3].flatMap((guests) =>
    [null, 6000].map((budget) => ({
      checkIn: d(ci), checkOut: d(co), guests, maxPricePerNightCents: budget,
      roomType: null, flintaOnly: false, anmeldung: false, pets: false, bbox: null, near: null,
      label: `${ci}->${co} guests=${guests} budget=${budget}`,
    })),
  ),
);

async function seed() {
  // Clear only the ids this test uses, so a developer's seed data survives.
  const ids = FIXTURES.map((f) => f.id).join(",");
  await sql(`DELETE FROM availability_blocks WHERE listing_id IN (${ids});`);
  await sql(`DELETE FROM listings WHERE id IN (${ids});`);
  await sql("DELETE FROM users WHERE id = 'pu';");
  await sql("INSERT INTO users (id,email,email_verified,is_admin,is_banned,member_status,id_check_status,account_email_required,community_activation_required,created_at,updated_at) VALUES ('pu','p@x.de',true,false,false,'member','verified',false,false,now(),now());");
  for (const f of FIXTURES) {
    await sql(`INSERT INTO listings (id,host_id,title,address,lat,lng,location,price_night_cents,fixed_stay_cents,fixed_stay_start_day,fixed_stay_end_day,price_per_night_cents,room_type,max_guests,min_nights,max_nights,flinta_only,deposit_cents,status,created_at,updated_at)
         VALUES (${f.id},'pu','L${f.id}','Berlin',52.5,13.4,ST_MakePoint(13.4,52.5)::geography,${f.fixed ? 'NULL' : f.price},${f.fixed?.cents ?? 'NULL'},${f.fixed?.startDay ?? 'NULL'},${f.fixed?.endDay ?? 'NULL'},${f.price},'whole_flat',${f.guests},${f.min ?? "NULL"},${f.max ?? "NULL"},false,0,'published',0,0);`);
    for (const [s, e] of f.blocks) {
      await sql(`INSERT INTO availability_blocks (listing_id,start_day,end_day) VALUES (${f.id},${d(s)},${d(e)});`);
    }
  }
}

describe.skipIf(!hasDatabase)("SQL / TypeScript parity", () => {
  beforeAll(async () => { await seed(); }, 120_000);
  afterAll(async () => {
    // Remove only this test's own fixtures, by the ids it created.
    const ids = FIXTURES.map((f) => f.id).join(",");
    await sql(`DELETE FROM availability_blocks WHERE listing_id IN (${ids});`);
    await sql(`DELETE FROM listings WHERE id IN (${ids});`);
    await sql("DELETE FROM users WHERE id = 'pu';");
    await db!.end();
  }, 120_000);

  it("agrees on every fixture across every search", async () => {
    const mismatches: string[] = [];

    for (const search of SEARCHES) {
      const { sql: query, binds } = exactMatchQuery(search);
      const matchedInSql = new Set((await run(query, binds)).map((r) => r.id as number));

      for (const f of FIXTURES) {
        const host: HostTerms = {
          blocks: f.blocks.map(([s, e]) => ({ startDay: d(s), endDay: d(e) })),
          minNights: f.min, maxNights: f.max,
          maxGuests: f.guests, pricePerNightCents: f.price,
        };
        const inTs = acceptsFixedStay(f.fixed, search) && isExactMatch(host, {
          stay: { checkIn: search.checkIn, checkOut: search.checkOut },
          guests: search.guests,
          maxPricePerNightCents: search.maxPricePerNightCents,
        });
        if (inTs !== matchedInSql.has(f.id)) {
          mismatches.push(`listing ${f.id} | ${search.label} | ts=${inTs} sql=${matchedInSql.has(f.id)}`);
        }
      }
    }

    expect(mismatches).toEqual([]);
  }, 600_000);

  it("uses the same radius boundary and explicit district rules as the application", async () => {
    const centre = { lat: 52.52, lng: 13.405, radiusM: 25_000 };
    const degrees = (m: number) => m / 6_371_008.771415059 * 180 / Math.PI;
    const search = { ...SEARCHES[0], candidateListingId: 9001, near: centre };
    for (const metres of [24_999.9, 25_000, 25_000.1, 25_100]) {
      const lat = centre.lat + degrees(metres);
      await db!`UPDATE listings SET location_is_coarse = true, location = ST_MakePoint(${centre.lng}, ${lat})::geography WHERE id = 9001`;
      const q = exactMatchQuery(search);
      const included = (await run(q.sql, q.binds)).length > 0;
      expect(included).toBe(insideExploreRadius(centre, lat, centre.lng));
      expect(included).toBe(metres <= 25_000);
    }
    // An older home counts from the grid point that maps show.
    await db!`UPDATE listings SET location_is_coarse = false, lat = 52.5213, lng = 13.4062 WHERE id = 9001`;
    const around = (lat: number, lng: number) => exactMatchQuery({ ...search, near: { lat, lng, radiusM: 1 } });
    const onGrid = around(52.52, 13.405);
    const offGrid = around(52.5213, 13.4062);
    expect(await run(onGrid.sql, onGrid.binds)).toHaveLength(1);
    expect(await run(offGrid.sql, offGrid.binds)).toHaveLength(0);
    await db!`UPDATE listings SET city = 'Berlin', country = 'DE', address = 'Berlin, Neukölln' WHERE id = 9001`;
    const districts = ["Kreuzberg", "Neukölln"].map(noticeboardNeighbourhood);
    const q = exactMatchQuery({ ...search, near: null, scope: { city: "Berlin", country: "DE", districts } });
    for (const district of [null, "Mitte", "Neukölln", " Kreuzberg, Berlin "]) {
      await db!`UPDATE listings SET neighbourhood = ${district} WHERE id = 9001`;
      expect((await run(q.sql, q.binds)).length > 0).toBe(district !== null && districts.includes(noticeboardNeighbourhood(district)));
    }
    const wide = exactMatchQuery({ ...search, near: null, scope: { city: "Berlin", country: "DE", districts: [] } });
    await db!`UPDATE listings SET neighbourhood = NULL WHERE id = 9001`;
    expect(await run(wide.sql, wide.binds)).toHaveLength(1);
    await db!`UPDATE listings SET city = 'Potsdam', neighbourhood = 'Babelsberg' WHERE id = 9001`;
    expect(await run(wide.sql, wide.binds)).toHaveLength(0);
    const surroundings = exactMatchQuery({ ...search, near: null,
      scope: { city: "Berlin", country: "DE", districts: [], locationNames: ["Berlin", "Potsdam"] } });
    expect(await run(surroundings.sql, surroundings.binds)).toHaveLength(1);
    const [missing] = await db!`SELECT ST_DWithin(NULL::geography, ST_MakePoint(${centre.lng}, ${centre.lat})::geography, ${centre.radiusM}, false) IS TRUE AS included`;
    expect(missing.included).toBe(insideExploreRadius(centre, null, null));

  });

});
