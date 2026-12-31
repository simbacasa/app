/**
 * Pictures for the invented people and homes on staging, and a number of people for homes without one. Runs with every
 * staging build (scripts/migrate-staging-hq.mjs) and only touches rows that
 * still have no picture, or the photos the seed gave them, so a tester's own change always stays.
 * It writes straight to the database: no alerts, messages or group posts.
 */
const lion = name => `/avatars/lions/${name}.png`;
const PEOPLE_PICTURES = {
  demo_staging_berlin_lea: "/samples/portrait-lea.jpg",
  demo_staging_berlin_sam: "/samples/portrait-sam.jpg",
  demo_staging_berlin_noor: lion("scarf"),
  u_gil: lion("headphones"),
  u_eli: lion("round-glasses"),
  u_finn: lion("sunglasses"),
  u_dara: lion("bucket-hat"),
  // Two of the team's own test accounts, with Boris's OK (29 Dec 2026).
  V4mARlR83vTuNK2sPqaoExLjCqO6ESjk: lion("relaxed"),
  qGMGDtteKtiy1whVsKJ004NoI9dRrH16: lion("classic"),
};
const OTHER_LIONS = ["relaxed", "classic", "scarf", "headphones", "round-glasses", "sunglasses", "bucket-hat"].map(lion);
/** Seeded accounts. Ids of people who signed up are random and have no underscore. */
const INVENTED_PEOPLE = "^(u|demo)_[a-z_]+$";

/** Seeded homes and their photos: the galleries they had before, and the one they show now. */
const VIEWS = ["main", "second", "kitchen", "bath"];
const gallery = (name, views = VIEWS) => views.map(view => `samples/homes/${name}-${view}.jpg`);
const HOME_PHOTOS = [
  // Bright room in a shared flat, Kreuzberg
  { id: 31, was: [gallery("shared"), gallery("shared", ["kitchen", "main", "second", "bath"])], now: gallery("garden") },
  // Room in an old-build flat, Prenzlauer Berg
  { id: 32, was: [gallery("shared"), gallery("altbau", ["second", "main", "kitchen", "bath"])], now: gallery("parquet") },
  // Compact flat, everything nearby, Friedrichshain
  { id: 33, was: [gallery("studio")], now: gallery("compact") },
  // Quiet room off the courtyard, Mitte
  { id: 35, was: [gallery("shared")], now: gallery("courtyard") },
];

export async function addStagingSamplePictures(sql) {
  let people = 0, homes = 0, capacities = 0;
  await sql.begin(async tx => {
    // Homes from before the number of people was required. Everything on staging is a test.
    ({ count: capacities } = await tx`update listings set max_guests = case when room_type = 'shared' then 1 else 2 end
      where max_guests is null`);
    const missing = await tx`select id from users where image is null
      and (id ~ ${INVENTED_PEOPLE} or id = any(${Object.keys(PEOPLE_PICTURES)})) order by id for update`;
    let next = 0;
    for (const { id } of missing) {
      const image = PEOPLE_PICTURES[id] ?? OTHER_LIONS[next++ % OTHER_LIONS.length];
      await tx`update users set image = ${image} where id = ${id}`;
      people++;
    }
    for (const { id, was, now } of HOME_PHOTOS) {
      const [home] = await tx`select id from listings where id = ${id} and host_id ~ ${INVENTED_PEOPLE} for update`;
      if (!home) continue;
      const photos = await tx`select r2_key from listing_photos where listing_id = ${id} order by sort_order, id`;
      const current = photos.map(row => row.r2_key).join();
      if (!was.some(keys => keys.join() === current)) continue;
      await tx`delete from listing_photos where listing_id = ${id}`;
      const rows = now.map((key, index) => ({ listing_id: id, r2_key: key, sort_order: index, created_at: Date.now() }));
      await tx`insert into listing_photos ${tx(rows, "listing_id", "r2_key", "sort_order", "created_at")}`;
      homes++;
    }
  });
  return { people, homes, capacities };
}
