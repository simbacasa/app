/**
 * LOCAL DRAFT test data for home swaps (docs/swap-draft.md). Safe to re-run:
 * it removes its own rows first. Local databases only, like scripts/seed.ts.
 *
 *   npx tsx --env-file=.env.local scripts/seed-swap-draft.ts
 *
 * Afterwards, signed in as Anna, search Berlin 1–20 Jan 2027:
 *  - "Fits both ways": Ben's whole flat (Ben looks in Hamburg, where Anna's flat is).
 *  - "Swap possible" on Cleo's whole flat (Cleo offers it while looking in Lisbon).
 */
import postgres from "postgres";
import { seedRefusal } from "../src/lib/seed-guard";
import { toDayNumber } from "../src/lib/dates";

const TAG = "[swap draft]";
const url = process.env.DATABASE_URL;
const refusal = seedRefusal(url);
if (refusal) { console.error(refusal); process.exit(1); }

const sql = postgres(url!, { prepare: false, onnotice: () => {} });

async function main() {
  const now = Date.now();
  const d = toDayNumber;
  const HAMBURG = { lat: 53.5511, lng: 9.9937 };
  const LISBON = { lat: 38.7223, lng: -9.1393 };
  const BERLIN = { lat: 52.52, lng: 13.405 };

  const seeded = await sql.begin(async (tx) => {
    // IDs can change whenever the sample listings are reseeded.
    async function availableListing(hostId: string): Promise<number> {
      const [listing] = await tx<{ id: number }[]>`
        SELECT l.id FROM listings l
        JOIN availability_blocks b ON b.listing_id = l.id
        WHERE l.host_id = ${hostId} AND l.status = 'published' AND l.city = 'Berlin'
          AND b.start_day <= ${d("2027-01-01")} AND b.end_day >= ${d("2027-01-20")}
        ORDER BY (l.room_type = 'whole_flat') DESC, l.id
        LIMIT 1`;
      if (!listing) {
        throw new Error(`No published Berlin place for ${hostId} is free 1–20 Jan 2027. Run the base sample seed first.`);
      }
      return listing.id;
    }

    const ben = await availableListing("u_ben");
    const cleo = await availableListing("u_cleo");

    await tx`DELETE FROM housing_requests WHERE note LIKE ${TAG + "%"}`;
    await tx`DELETE FROM listings WHERE description LIKE ${TAG + "%"}`;

    // Anna's own flat in Hamburg: what she offers as a swap.
    const [anna] = await tx`
      INSERT INTO listings (host_id, title, description, address, city, country, currency, lat, lng, location,
        price_month_cents, price_per_night_cents, room_type, max_guests, status, created_at, updated_at)
      VALUES ('u_anna', 'Whole flat by the Elbe, Ottensen', ${TAG + " Anna's own place, offered as a swap."},
        'Ottensen, Hamburg', 'Hamburg', 'DE', 'EUR', ${HAMBURG.lat}, ${HAMBURG.lng},
        ST_SetSRID(ST_MakePoint(${HAMBURG.lng}, ${HAMBURG.lat}), 4326)::geography,
        90000, 3000, 'whole_flat', 2, 'published', ${now}, ${now})
      RETURNING id`;
    await tx`INSERT INTO availability_blocks (listing_id, start_day, end_day)
              VALUES (${anna.id}, ${d("2027-01-01")}, ${d("2027-02-01")})`;

    const search = (seeker: string, city: string, at: { lat: number; lng: number },
      from: string, to: string, swapListingId: number) => tx`
      INSERT INTO housing_requests (seeker_id, city, country, currency, city_lat, city_lng, note,
        check_in, check_out, room_type, guests, swap_listing_id, status, created_at, updated_at)
      VALUES (${seeker}, ${city}, ${city === "Lisbon" ? "PT" : "DE"}, 'EUR', ${at.lat}, ${at.lng},
        ${TAG + " test search"}, ${d(from)}, ${d(to)}, 'either', 1, ${swapListingId}, 'open', ${now}, ${now})`;

    // Anna's search matches Ben both ways. Cleo is available for a swap in one direction.
    await search("u_anna", "Berlin", BERLIN, "2027-01-01", "2027-01-20", anna.id);
    await search("u_ben", "Hamburg", HAMBURG, "2027-01-05", "2027-01-25", ben);
    await search("u_cleo", "Lisbon", LISBON, "2027-01-03", "2027-01-18", cleo);
    return { anna: anna.id, ben, cleo };
  });

  console.log(`Swap test data ready. Anna: ${seeded.anna}, Ben: ${seeded.ben}, Cleo: ${seeded.cleo}.`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => sql.end());
