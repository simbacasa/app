/** Fill missing NoticeGlobe activity in an existing, isolated local demo database. */
import postgres from "postgres";
import { getSql } from "../src/db";
import { cities } from "../src/components/noticeglobe/fixtures";
import { todayInBerlin } from "../src/lib/dates";
import { noticeGlobeCities } from "../src/lib/noticeglobe";
import { sampleListingPhotos } from "./sample-listing-photos";

const destinations = [
  ["Berlin", "EUR", 4200], ["Paris", "EUR", 5200], ["Lisbon", "EUR", 3800],
  ["Barcelona", "EUR", 4600], ["Cape Town", "ZAR", 62000], ["Nairobi", "KES", 380000],
  ["Tokyo", "JPY", 550000], ["Mumbai", "INR", 260000], ["Melbourne", "AUD", 6200],
  ["Wellington", "NZD", 6500], ["New York", "USD", 6800], ["Vancouver", "CAD", 7200],
  ["Mexico City", "MXN", 72000], ["Bogotá", "COP", 11000000], ["Buenos Aires", "ARS", 3100000],
] as const;

const extraPlaces = [
  { name: "Paris", country: "FR", lat: 48.8566, lng: 2.3522 },
  { name: "Mumbai", country: "IN", lat: 19.076, lng: 72.8777 },
];

const homeTitles = ["Quiet flat with a reading nook", "Sunny studio near the market", "A lived-in home with morning light"];
const hostNames = ["Mina", "Robin", "Jo", "Nadia", "Lucía", "Ari"];
const seekerNames = ["Noor", "Lea", "Sam", "Inez", "Sofia", "Jules"];
const homeNotes = [
  "A quiet place with a desk and a well-stocked kitchen. There is a bakery nearby and plenty of afternoon light.",
  "I’m away visiting family and would love someone to enjoy my place in the meantime. It’s close to the market and public transport.",
  "My home has plants, a small dining table and a few favourite books you’re welcome to borrow. The neighbourhood is easy to explore on foot.",
];
const searchNotes = [
  "I’m visiting friends and looking for a calm place to come back to in the evenings. A shared room in a friendly household or a small flat would work well.",
  "I’ll be in town for a short creative project. I usually cook at home and would love a neighbourhood with good public transport.",
  "I’m spending some time getting to know the city. I’d like somewhere quiet with a table to work at and shops within walking distance.",
];
const demoLabel = "Fictional listing for the local NoticeGlobe preview.";

async function main() {
  const url = process.env.DATABASE_URL;
  const target = url ? new URL(url) : null;
  if (!target || !["localhost", "127.0.0.1", "::1", "[::1]"].includes(target.hostname)
    || !/\/(?:[^/]*_)?(?:demo|preview|test)(?:_[a-z0-9]+)*$/i.test(target.pathname)
    || process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production" || process.env.APP_ENV === "production") {
    throw new Error("NoticeGlobe demo fixtures require an isolated loopback demo, preview or test database.");
  }

  const db = postgres(url!, { prepare: false, max: 1 });
  const start = todayInBerlin() + 10;
  const now = Date.now();

  try {
    await db.begin(async tx => {
      await tx`select pg_advisory_xact_lock(hashtext('simbacasa-noticeglobe-demo'))`;
      const activity = await noticeGlobeCities();
      for (const [index, [name, currency, rate]] of destinations.entries()) {
        const place = [...cities, ...extraPlaces].find(candidate => candidate.name === name);
        if (!place) throw new Error(`Missing demo city: ${name}`);
        const { country, lat, lng } = place;
        const existing = activity.find(candidate => candidate.country === country && candidate.name.toLowerCase() === name.toLowerCase());
        if (existing?.homes && existing.searches) continue;
        const key = name.toLowerCase().normalize("NFKD").replace(/[^a-z]+/g, "-");
        const roomType = index % 3 === 0 ? "shared" : "whole_flat";
        const firstDay = start + index % 8;
        const lastDay = firstDay + [20, 33, 65][index % 3];

        const [city] = await tx`insert into listing_cities (provider_id, name, country, lat, lng)
          values (${"local-noticeglobe:" + country + ":" + key}, ${name}, ${country}, ${lat}, ${lng})
          on conflict (provider_id) do update set name = excluded.name returning id`;

        async function createMember(role: "host" | "seeker", displayName: string) {
          const id = "demo_noticeglobe_" + role + "_" + key;
          await tx`insert into users (id, email, name, image, member_status, id_check_status, id_checked_at,
              community_activation_required, account_email_required, onboarding_profile_at, house_rules_accepted_at, onboarding_completed_at)
            values (${id}, ${id + "@example.invalid"}, ${displayName}, '/avatars/lions/classic.png', 'member', 'verified', now(),
              false, false, now(), now(), now()) on conflict (id) do nothing`;
          return id;
        }

        if (!existing?.homes) {
          const hostId = await createMember("host", hostNames[index % hostNames.length]);
          const title = homeTitles[index % homeTitles.length] + ", " + name;
          const [listing] = await tx<{ id: number }[]>`insert into listings (host_id, title, description, summary, address, city, city_id,
              country, currency, lat, lng, location, location_is_coarse, price_night_cents,
              price_per_night_cents, room_type, flatmate_count, max_guests, deposit_cents, utilities_included,
              mandatory_costs, status, availability_confirmed_at, created_at, updated_at)
            values (${hostId}, ${title}, ${homeNotes[index % homeNotes.length] + "\n\n" + demoLabel},
              ${homeNotes[index % homeNotes.length]}, ${name}, ${name}, ${city.id}, ${country}, ${currency},
              ${lat}, ${lng}, ST_MakePoint(${lng}, ${lat})::geography, true, ${rate}, ${rate}, ${roomType},
              ${roomType === "shared" ? 1 : null}, 2, 0, true, 'None', 'published', now(), ${now}, ${now}) returning id`;
          await tx`insert into availability_blocks (listing_id, start_day, end_day) values (${listing.id}, ${firstDay}, ${lastDay})`;
          const photos = sampleListingPhotos(title, roomType).map((photo, sortOrder) => ({
            listing_id: listing.id, r2_key: photo, sort_order: sortOrder, created_at: now,
          }));
          await tx`insert into listing_photos ${tx(photos, "listing_id", "r2_key", "sort_order", "created_at")}`;
        }

        if (!existing?.searches) {
          const seekerId = await createMember("seeker", seekerNames[index % seekerNames.length]);
          const [search] = await tx<{ id: number }[]>`insert into housing_requests (seeker_id, city, country, currency, city_lat, city_lng,
              note, check_in, check_out, max_budget_cents, budget_period, room_type, guests, status,
              availability_confirmed_at, created_at, updated_at)
            values (${seekerId}, ${name}, ${country}, ${currency}, ${lat}, ${lng},
              ${searchNotes[index % searchNotes.length] + "\n\n" + demoLabel}, ${firstDay + 2}, ${lastDay - 2},
              ${rate}, 'night', ${index % 2 ? "either" : roomType}, ${index % 3 ? 1 : 2}, 'open', now(), ${now}, ${now}) returning id`;
          await tx`insert into housing_request_periods (request_id,kind,ordinal,start_day,end_day)
            values (${search.id}, 'requested', 1, ${firstDay + 2}, ${lastDay - 2}) on conflict do nothing`;
        }
      }
    });
    console.log("Local NoticeGlobe destinations:", destinations.map(([name]) => name).join(", "));
  } finally {
    await Promise.all([db.end(), getSql().end()]);
  }
}

void main().catch(error => {
  console.error(error instanceof Error ? error.message : "NoticeGlobe examples could not be added.");
  process.exitCode = 1;
});
