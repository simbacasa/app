/** Add clearly labelled international examples to an existing local demo database. */
import postgres from "postgres";
import { cities } from "../src/components/noticeglobe/fixtures";
import { todayInBerlin } from "../src/lib/dates";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url || !["localhost", "127.0.0.1", "::1", "[::1]"].includes(new URL(url).hostname)
    || process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production" || process.env.APP_ENV === "production") {
    throw new Error("NoticeGlobe demo fixtures require a loopback development database.");
  }

  const db = postgres(url, { prepare: false });
  const currency = new Map([
    ["PT", "EUR"], ["ES", "EUR"], ["DK", "DKK"], ["TR", "TRY"], ["US", "USD"],
    ["ZA", "ZAR"], ["JP", "JPY"], ["AU", "AUD"], ["MX", "MXN"], ["NZ", "NZD"],
  ]);
  const places = cities.filter(city => currency.has(city.country));
  const demoTitle = "Local demo · A home in ";
  const demoNote = "Local demo · Fictional home search for NoticeGlobe review.";
  const start = todayInBerlin() + 14;
  const now = Date.now();

  try {
    await db.begin(async tx => {
      await tx`select pg_advisory_xact_lock(hashtext('simbacasa-noticeglobe-demo'))`;
      const [member] = await tx`select id from users where id = 'u_anna' and email = 'u_anna@users.telegram.invalid'
        and member_status = 'member' and id_check_status = 'verified' and not is_banned`;
      if (!member) throw new Error("The verified synthetic Anna account is required.");
      for (const [index, place] of places.entries()) {
        const { name, country, lat, lng } = place;
        const unit = currency.get(country)!;
        const rate = [2400, 2800, 19000, 110000, 4800, 55000, 480000, 5200, 65000, 5500][index];
        const [city] = await tx`insert into listing_cities (provider_id, name, country, lat, lng)
          values (${`local-noticeglobe:${country}`}, ${name}, ${country}, ${lat}, ${lng})
          on conflict (provider_id) do update set name = excluded.name returning id`;
        if (index % 3 !== 1) {
          const title = demoTitle + name;
          const [existing] = await tx`select id from listings where host_id = ${member.id} and title = ${title}`;
          if (!existing) {
            const [listing] = await tx`insert into listings (host_id, title, description, address, city, city_id,
                country, currency, lat, lng, location, location_is_coarse, price_night_cents,
                price_per_night_cents, room_type, status, availability_confirmed_at, created_at, updated_at)
              values (${member.id}, ${title}, 'Fictional home for local NoticeGlobe review.', ${name},
                ${name}, ${city.id}, ${country}, ${unit}, ${lat}, ${lng}, ST_MakePoint(${lng}, ${lat})::geography,
                true, ${rate}, ${rate}, 'whole_flat', 'published', now(), ${now}, ${now}) returning id`;
            await tx`insert into listing_photos (listing_id, r2_key, sort_order, created_at)
              values (${listing.id}, 'samples/homes/studio-main.jpg', 0, ${now})`;
            await tx`insert into availability_blocks (listing_id, start_day, end_day) values (${listing.id}, ${start}, ${start + 28})`;
          }
        }
        if (index % 3 !== 2) {
          const [existing] = await tx`select id from housing_requests where seeker_id = ${member.id}
            and country = ${country} and city = ${name} and note = ${demoNote}`;
          if (!existing) await tx`insert into housing_requests (seeker_id, city, country, currency, city_lat, city_lng,
            note, check_in, check_out, max_budget_cents, budget_period, room_type, status,
            availability_confirmed_at, created_at, updated_at)
            values (${member.id}, ${name}, ${country}, ${unit}, ${lat}, ${lng}, ${demoNote}, ${start}, ${start + 21},
              ${rate * 23}, 'month', 'either', 'open', now(), ${now}, ${now})`;
        }
      }
    });
    console.log(`Local NoticeGlobe destinations: ${places.map(place => place.name).join(", ")}`);
  } finally {
    await db.end();
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : "NoticeGlobe fixtures could not be added.");
  process.exitCode = 1;
});
