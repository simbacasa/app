/** Add independent demo listings to the local dataset without resetting it. */
import postgres from "postgres";
import { todayInBerlin } from "../src/lib/dates";
import { LOCAL_OFFER_TEST_MEMBERS } from "../src/lib/dev-sign-in";
import { seedRefusal } from "../src/lib/seed-guard";
import { sampleListingPhotos } from "./sample-listing-photos";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl || seedRefusal(databaseUrl, {
  VERCEL_ENV: process.env.VERCEL_ENV,
  APP_ENV: process.env.APP_ENV,
})) {
  throw new Error("Demo offers require a local development database.");
}

const offers = [
  { title: "Sunny studio by the canal", area: "Kreuzberg", lat: 52.498, lng: 13.403, price: 5200, type: "whole_flat" },
  { title: "Bright room near the park", area: "Friedrichshain", lat: 52.515, lng: 13.454, price: 3700, type: "shared" },
  { title: "Quiet flat with a reading nook", area: "Schöneberg", lat: 52.483, lng: 13.355, price: 6200, type: "whole_flat" },
  { title: "Guest room with afternoon light", area: "Moabit", lat: 52.529, lng: 13.342, price: 4000, type: "shared" },
] as const;

const sql = postgres(databaseUrl, { prepare: false, max: 1 });
const today = todayInBerlin();

async function main() {
  try {
    await sql.begin(async (tx) => {
      for (const [index, member] of LOCAL_OFFER_TEST_MEMBERS.entries()) {
        const [created] = await tx`
          INSERT INTO users (id, email, email_verified, name, bio, member_status, id_check_status,
            id_checked_at, onboarding_profile_at, house_rules_accepted_at, onboarding_completed_at, created_at, updated_at)
          VALUES (${member.id}, ${member.id + "@users.telegram.invalid"}, true, ${member.label},
            'Fictional host for the local SimbaCasa demo.', 'member', 'verified', now(), now(), now(), now(), now(), now())
          ON CONFLICT (id) DO NOTHING RETURNING id`;
        if (!created) continue;

        const offer = offers[index];
        const title = `${offer.title}, ${offer.area}`;
        const [listing] = await tx<{ id: number }[]>`
          INSERT INTO listings (host_id, title, description, summary, address, city, country,
            lat, lng, location, price_night_cents, price_per_night_cents, room_type, flatmate_count,
            max_guests, flinta_only, deposit_cents, utilities_included, mandatory_costs,
            fair_rent_pledged_at, status, created_at, updated_at)
          VALUES (${member.id}, ${title}, 'Illustrative home and photography for the local preview.',
            'Sample home for the local SimbaCasa Noticeboard.', ${offer.area + ", Berlin"}, 'Berlin', 'DE',
            ${offer.lat}, ${offer.lng}, ST_MakePoint(${offer.lng}, ${offer.lat})::geography,
            ${offer.price}, ${offer.price}, ${offer.type}, ${offer.type === "shared" ? 1 : null}, 2, false,
            0, true, 'None', now(), 'published', ${Date.now()}, ${Date.now()})
          RETURNING id`;
        await tx`INSERT INTO availability_blocks (listing_id, start_day, end_day)
          VALUES (${listing.id}, ${today + index + 1}, ${today + index + 55})`;
        const photos = sampleListingPhotos(title, offer.type).map((key, index) => ({
          listing_id: listing.id, r2_key: key, sort_order: index, created_at: Date.now(),
        }));
        await tx`INSERT INTO listing_photos ${tx(photos, "listing_id", "r2_key", "sort_order", "created_at")}`;
        console.log(`Added ${member.label} and local offer #${listing.id}.`);
      }
    });
  } finally {
    await sql.end();
  }
}

void main().catch((error: unknown) => {
  const name = error instanceof Error ? error.name : "UnknownError";
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
  console.error("Could not add local demo accounts and offers.", name, code);
  process.exitCode = 1;
});
