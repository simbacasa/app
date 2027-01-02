/**
 * Invented members, homes, searches and past stays, so staging feels lived in for testers.
 * Runs with every staging build (scripts/migrate-staging-hq.mjs), before the pictures are added.
 * Someone who is already there is left alone with everything a tester changed about them.
 * It writes straight to the database: no alerts, messages or group posts, and nobody here has a
 * Telegram account or an address that can receive mail.
 */
const DAY = 86_400_000;
const today = () => Math.floor((Date.now() + 3_600_000) / DAY);

const gallery = (name, ...views) => views.map(view => `samples/homes/${name}-${view}.jpg`);

export const HOSTS = [
  { id: "demo_host_ines", name: "Inês", bio: "Ceramicist. I leave the city for a few weeks whenever my kiln needs a rest.", answers: { littleJoy: "Coffee on the front step before the street wakes up." },
    home: { title: "Sunny flat in Graça, close to the viewpoint", city: "Lisbon", country: "PT", centre: [38.72, -9.14], area: "Graça", at: [38.717, -9.131], currency: "EUR", night: 62, month: 1350, type: "whole_flat", guests: 2,
      summary: "Blue tiles, a sunny corner to read in and the viewpoint around the corner.",
      description: "My home for the past six years. The kitchen is the heart of it and gets the morning sun. The bedroom faces the quiet side.\n\nThe tram stops nearby, but the hill is worth walking once a day. Please water the plants by the window.",
      features: { wifi: true, washer: true, workspace: true }, sqm: 54, bedrooms: 1, blocks: [[9, 75]], minNights: 5, photos: gallery("lisbon", "kitchen", "main", "second", "bath") } },
  { id: "demo_host_astrid", name: "Astrid", bio: "Teacher, winter swimmer and keen baker. My sourdough starter is called Bent.", answers: { homeSuperpower: "I can feed eight people from one pot." },
    home: { title: "Bright 2-room flat in Nørrebro, near the lakes", city: "Copenhagen", country: "DK", centre: [55.68, 12.57], area: "Nørrebro", at: [55.694, 12.549], currency: "DKK", night: null, month: 11500, type: "whole_flat", guests: 3,
      summary: "A calm flat with a long table, big windows and room for a bike in the yard.",
      description: "I'm spending the spring with my sister in Bergen and would love someone to enjoy the flat while I'm away.\n\nThe kitchen is big enough to work, cook and have friends over. The lakes are ten minutes away by bike and you can use mine.",
      features: { wifi: true, dishwasher: true, washer: true }, sqm: 71, bedrooms: 1, blocks: [[20, 110]], minNights: 28, photos: gallery("copenhagen", "kitchen", "second", "bath") } },
  { id: "demo_host_lukas", name: "Lukas", bio: "Bookseller and slow reader. I play the cello, never after eight.", answers: { essentialItem: "The armchair next to the fireplace." },
    home: { title: "Room in a cosy shared flat in Neubau, 7th district", city: "Vienna", country: "AT", centre: [48.208, 16.373], area: "Neubau", at: [48.202, 16.349], currency: "EUR", night: null, month: 640, type: "shared", flatmates: 1, guests: 1,
      summary: "Your own room, shared books and a living room with a fireplace.",
      description: "I'm looking for someone to share the flat with. You'd have the bedroom with the white iron bed. We'd share the kitchen, the bathroom and about nine hundred books.\n\nI work in a bookshop during the week and like quiet evenings and long breakfasts on Sundays.",
      features: { wifi: true, washer: true }, sqm: 18, bedrooms: 1, openFrom: 15, minNights: 60, photos: gallery("vienna", "main", "second", "kitchen") } },
  { id: "demo_host_camille", name: "Camille", bio: "Costume maker. My flat is tidy, my sewing room is not.", answers: { perfectSunday: "The flea market, then soup." },
    home: { title: "Quiet flat in Belleville, lovely neighbourhood", city: "Paris", country: "FR", centre: [48.86, 2.35], area: "Belleville", at: [48.872, 2.38], currency: "EUR", night: 75, month: 1450, type: "whole_flat", guests: 2,
      summary: "A soft sofa, a small kitchen and one of the best bakeries in the area downstairs.",
      description: "I'm on tour with a theatre company, so the flat is free for a few weeks. It's on the third floor and looks onto the courtyard, so you hardly hear the street.\n\nThe kitchen is small and has everything you need. The park with the view over the city is a short walk uphill.",
      features: { wifi: true, bathtub: false, workspace: true }, sqm: 42, bedrooms: 1, blocks: [[5, 40]], minNights: 4, photos: gallery("paris", "main", "second", "kitchen", "bath") } },
  { id: "demo_host_marc", name: "Marc", bio: "Sound designer. I collect old radios and new recipes.", answers: { homeName: "Radio Gràcia." },
    home: { title: "Flat with balcony in the heart of Gràcia", city: "Barcelona", country: "ES", centre: [41.38, 2.17], area: "Gràcia", at: [41.403, 2.157], currency: "EUR", night: 58, month: null, type: "whole_flat", guests: 2,
      summary: "Morning sun, a marble kitchen counter and lively squares nearby.",
      description: "I travel for work every few weeks and like the flat to be used while I'm gone. The balcony gets the sun until noon.\n\nThe squares nearby are lively in the evening. The bedroom is at the back, so you'll sleep well.",
      features: { wifi: true, balcony: true, elevator: true }, sqm: 58, bedrooms: 1, blocks: [[12, 60], [80, 120]], minNights: 3, photos: gallery("barcelona", "main", "kitchen", "second", "bath") } },
  { id: "demo_host_sanne", name: "Sanne", bio: "Illustrator, mother of Mik (4) and table football champion of the house.", answers: { homeSuperpower: "Finding the missing puzzle piece." },
    home: { title: "Family home in Amsterdam Noord, 5 min to the ferry", city: "Amsterdam", country: "NL", centre: [52.37, 4.89], area: "Noord", at: [52.392, 4.918], currency: "EUR", night: 95, month: 2100, type: "whole_flat", guests: 4,
      summary: "Bunting, a world map, a wooden kitchen and a room full of toys.",
      description: "Our home is colourful and made for children. There's a small room with toys and a changing table and a big living room where we draw and play.\n\nWe'd love to swap with another family. The free ferry takes you to Central Station in a few minutes.",
      features: { wifi: true, washer: true, dishwasher: true, garden: true }, sqm: 96, bedrooms: 2, blocks: [[25, 53]], minNights: 7, swap: "Lisbon, Barcelona or anywhere near the sea", photos: gallery("amsterdam", "main", "kitchen", "second", "bath") } },
  { id: "demo_host_theo", name: "Theo", bio: "Gardener by day, quiz host on Tuesdays.", answers: { littleJoy: "The first cup of tea after work." },
    home: { title: "Room in a friendly flatshare in Hackney", city: "London", country: "GB", centre: [51.5, -0.12], area: "Hackney", at: [51.545, -0.055], currency: "GBP", night: null, month: 850, type: "shared", flatmates: 2, guests: 1,
      summary: "A small, bright room, two easy-going flatmates and a very big sofa.",
      description: "Our flatmate is away for three months, so their room is free. It's small and bright with a desk by the window.\n\nThere are two of us. We cook together about once a week and otherwise everyone does their own thing.",
      features: { wifi: true, workspace: true, washer: true }, sqm: 11, bedrooms: 1, blocks: [[10, 100]], minNights: 30, photos: gallery("london", "second", "main", "kitchen") } },
  { id: "demo_host_giulia", name: "Giulia", bio: "Restorer of old frescoes. I know where the good artichokes are.", answers: { essentialItem: "A proper coffee pot." },
    home: { title: "Charming old flat in the middle of Trastevere", city: "Rome", country: "IT", centre: [41.9, 12.5], area: "Trastevere", at: [41.888, 12.469], currency: "EUR", night: 70, month: 1300, type: "whole_flat", guests: 2,
      summary: "Terracotta kitchen, marble bathroom and cool rooms even in summer.",
      description: "The flat belonged to my grandmother and still has her kitchen. The walls are thick, so it stays quiet and cool.\n\nI'm working in Naples for two months. The market is five minutes away and closes at two.",
      features: { wifi: true, bathtub: true, washer: true }, sqm: 63, bedrooms: 1, blocks: [[30, 90]], minNights: 7, photos: gallery("rome", "second", "main", "kitchen", "bath") } },
  { id: "demo_host_maya", name: "Maya", bio: "Radio producer. Olive the pug makes the decisions.", answers: { homeName: "Olive's place." },
    home: { title: "Spacious 1-bedroom in Brooklyn, close to the subway", city: "New York", country: "US", centre: [40.71, -74.01], area: "Brooklyn", at: [40.687, -73.98], currency: "USD", night: 110, month: 2300, type: "whole_flat", guests: 2,
      summary: "A huge sofa, a kitchen bar and a view over the rooftops.",
      description: "Olive the pug and I are visiting my parents in Maine. She takes up half the sofa in the photo, but it's all yours while we're away.\n\nThe subway is two blocks away. There's a laundry room in the basement.",
      features: { wifi: true, elevator: true, dishwasher: true }, sqm: 60, bedrooms: 1, blocks: [[14, 45]], minNights: 5, photos: gallery("newyork", "main", "kitchen", "second") } },
  { id: "demo_host_diego", name: "Diego", bio: "Cook and weekend carpenter. I built the bench in the hallway.", answers: { perfectSunday: "Tamales, then a long nap." },
    home: { title: "Colourful house with garden in Roma Norte", city: "Mexico City", country: "MX", centre: [19.43, -99.13], area: "Roma Norte", at: [19.418, -99.162], currency: "MXN", night: 950, month: 18500, type: "whole_flat", guests: 4,
      summary: "Yellow walls, a kitchen made for cooking and a wooden bedroom by the garden.",
      description: "The house is full of colour and has a big kitchen with a table for six. The bedroom has stained glass windows and opens onto the garden.\n\nThere's a good market three streets away. I'm happy to share my list of places to eat.",
      features: { wifi: true, garden: true, workspace: true }, sqm: 88, bedrooms: 2, openFrom: 7, minNights: 7, photos: gallery("mexico", "kitchen", "main", "second") } },
  { id: "demo_host_thandi", name: "Thandi", bio: "Marine biologist. If the wind is right, I'm in the water.", answers: { littleJoy: "Sand in my shoes on a weekday." },
    home: { title: "Peaceful flat in Observatory, near the cafés", city: "Cape Town", country: "ZA", centre: [-33.92, 18.42], area: "Observatory", at: [-33.938, 18.467], currency: "ZAR", night: 720, month: 13500, type: "whole_flat", guests: 2,
      summary: "Green outside every window and close to cafés and the train.",
      description: "I'm on a research ship until the autumn. The living room looks straight into the trees and the kitchen gets the late sun.\n\nThe neighbours are lovely and will show you how the rubbish works.",
      features: { wifi: true, garden: true, workspace: true }, sqm: 65, bedrooms: 1, blocks: [[8, 130]], minNights: 10, photos: gallery("capetown", "main", "second", "kitchen") } },
  { id: "demo_host_ren", name: "Ren", bio: "Translator. I work at night and walk in the morning.", answers: { essentialItem: "A good reading lamp." },
    home: { title: "Tiny home in Shimokitazawa, 7 min to the station", city: "Tokyo", country: "JP", centre: [35.68, 139.76], area: "Shimokitazawa", at: [35.661, 139.667], currency: "JPY", night: 9500, month: 190000, type: "whole_flat", guests: 2,
      summary: "A bunk bed under the roof, a desk by the window and many, many books.",
      description: "A small home for people who like small homes. You sleep under the roof and work in a study full of books.\n\nThe area has second-hand shops, tiny theatres and good curry. The station is seven minutes away on foot.",
      features: { wifi: true, workspace: true, washer: true }, sqm: 34, bedrooms: 1, blocks: [[18, 70]], minNights: 6, photos: gallery("tokyo", "second", "main") } },
  { id: "demo_host_jonna", name: "Jonna", bio: "Hebamme, Hobbygärtnerin und Frühaufsteherin.", answers: { homeSuperpower: "Ich bekomme jede Pflanze wieder hin." },
    home: { title: "Sonniges WG-Zimmer in Plagwitz, nah am Kanal", city: "Leipzig", country: "DE", centre: [51.34, 12.374], area: "Plagwitz", at: [51.327, 12.333], currency: "EUR", night: null, month: 390, type: "shared", flatmates: 2, guests: 1,
      summary: "Helles Zimmer mit Schreibtisch, große Küche und der Kanal gleich um die Ecke.",
      description: "Wir sind zu zweit und suchen eine dritte Person für unsere WG. Dein Zimmer ist möbliert und geht zum ruhigen Hof.\n\nWir kochen gern zusammen und lassen uns auch mal in Ruhe. Zum Kanal sind es fünf Minuten.",
      features: { wifi: true, washer: true, workspace: true, bathtub: true }, sqm: 16, bedrooms: 1, openFrom: 20, minNights: 90, anmeldung: true, photos: gallery("shared", "main", "second", "kitchen", "bath") } },
];

export const SEEKERS = [
  { id: "demo_seeker_emre", name: "Emre", bio: "Furniture designer, tidy and early to bed.", search: { city: "Copenhagen", country: "DK", centre: [55.68, 12.57], currency: "DKK", budget: 12000, period: "month", type: "either", guests: 1, dates: [25, 85],
    note: "I'm joining a workshop in Copenhagen for two months and looking for a room or a small flat. I'm out most of the day, I love cooking and I always fix what squeaks." } },
  { id: "demo_seeker_yuki", name: "Yuki", bio: "Photographer who travels with two cameras and one pan.", search: { city: "Lisbon", country: "PT", centre: [38.72, -9.14], currency: "EUR", budget: 1400, period: "month", type: "whole_flat", guests: 1, dates: [14, 45],
    note: "I'm working on a photo series about staircases, so Lisbon it is. A quiet place with good light would be perfect. I leave every home a little tidier than I found it." } },
  { id: "demo_seeker_amara", name: "Amara", bio: "Nurse and choir singer.", search: { city: "London", country: "GB", centre: [51.5, -0.12], currency: "GBP", budget: 900, period: "month", type: "shared", guests: 1, dates: [12, 95],
    note: "I'm starting a three-month placement at a hospital in East London. I'd love a room with kind flatmates who don't mind an occasional night shift." } },
  { id: "demo_seeker_rafael", name: "Rafael", bio: "Profe de español y bailarín regular.", search: { city: "Mexico City", country: "MX", centre: [19.43, -99.13], currency: "MXN", budget: 19000, period: "month", type: "either", guests: 1, dates: [20, 80],
    note: "Busco un lugar tranquilo en la Ciudad de México para dos meses. Doy clases en línea por la mañana, así que necesito buen wifi. Me encantan las plantas y las cocinas grandes." } },
  { id: "demo_seeker_hanna", name: "Hanna", bio: "Tischlerin mit Fernweh.", search: { city: "Hamburg", country: "DE", centre: [53.55, 9.99], currency: "EUR", budget: 1100, period: "month", type: "either", guests: 1, dates: [21, 56],
    note: "Ich helfe fünf Wochen lang in der Werkstatt einer Freundin aus und suche ein Zimmer oder eine kleine Wohnung in Hamburg. Ich bin ruhig, ordentlich und koche gern." } },
  { id: "demo_seeker_zoe", name: "Zoe", bio: "Travelling with Sam, a guitar and very little else.", search: { city: "Barcelona", country: "ES", centre: [41.38, 2.17], currency: "EUR", budget: 65, period: "night", type: "whole_flat", guests: 2, dates: [16, 40],
    note: "There are two of us, coming to Barcelona to visit friends and write songs. We play quietly and water plants reliably. A balcony would make us very happy." } },
  { id: "demo_seeker_kwame", name: "Kwame", bio: "Architect. Always sketching, rarely lost.", search: { city: "Cape Town", country: "ZA", centre: [-33.92, 18.42], currency: "ZAR", budget: 15000, period: "month", type: "whole_flat", guests: 2, dates: [30, 75],
    note: "My partner and I are spending six weeks in Cape Town for a building project. We're looking for a small home with a table to draw at and trees nearby, if possible." } },
  { id: "demo_seeker_priya", name: "Priya", bio: "Researcher, tea drinker, no pets.", search: { city: "New York", country: "US", centre: [40.71, -74.01], currency: "USD", budget: 2400, period: "month", type: "either", guests: 1, dates: [15, 44],
    note: "I'm in New York for a month of archive work. I need a desk, a kettle and a subway stop. I'm quiet company and happy to look after a cat." } },
  { id: "demo_seeker_elif", name: "Elif", bio: "Film editor from Ankara.", search: { city: "Istanbul", country: "TR", centre: [41.01, 28.98], currency: "TRY", budget: 45000, period: "month", type: "either", guests: 1, dates: [28, 90],
    note: "I'm editing a documentary in Istanbul and looking for a place on either side of the water. Fast internet matters more to me than a view, but a view would be lovely." } },
  { id: "demo_seeker_tomas", name: "Tomás", bio: "Football coach and pastry fan.", search: { city: "Buenos Aires", country: "AR", centre: [-34.6, -58.38], currency: "USD", budget: 700, period: "month", type: "shared", guests: 1, dates: [35, 95],
    note: "I'm coaching a youth team for two months and would love a room in a shared home. I'm sociable, I do the washing up and I know a good alfajor when I see one." } },
  { id: "demo_seeker_mei", name: "Mei", bio: "Game designer and stationery collector.", search: { city: "Tokyo", country: "JP", centre: [35.68, 139.76], currency: "JPY", budget: 200000, period: "month", type: "whole_flat", guests: 1, dates: [22, 60],
    note: "I'm visiting friends in Tokyo and working on a small game about a lost umbrella. A tiny flat is fine. I'd love to be near a good stationery shop." } },
];

/** Past stays: who hosted whom, how many days ago it ended, how long it was and what each of them wrote. */
const STAYS = [
  ["demo_host_ines", "demo_seeker_yuki", 74, 21, "Inês left a map with her favourite corners and a jar of olives. The kitchen in the morning light is even better than in the photos.", "Yuki looked after everything beautifully. My plants have never looked this good."],
  ["demo_host_camille", "demo_host_marc", 96, 9, "Such a peaceful flat. I heard more birds than cars and found the bakery on day one.", "Marc was easy to talk to, left the flat spotless and a radio playlist on the fridge."],
  ["demo_host_marc", "demo_host_giulia", 51, 12, "Everything was as described. I had breakfast on the balcony every day, even in November.", "Giulia is a wonderful guest. She even fixed the dripping tap."],
  ["demo_host_theo", "demo_seeker_amara", 130, 30, "I felt at home after one evening. Theo and the others are kind, funny and good at sharing a bathroom.", "Amara is considerate and great company. We miss the singing in the kitchen."],
  ["demo_host_diego", "demo_seeker_rafael", 63, 28, "La casa tiene muchísima vida y la cocina es un sueño. Diego contesta rápido y recomienda bien.", "Rafael cuidó la casa como si fuera suya. Bienvenido cuando quiera."],
  ["demo_host_sanne", "demo_host_astrid", 110, 7, "The perfect home for a week with my nieces. We're now quite good at table football.", "Astrid left us fresh bread and a very tidy toy corner. Come back any time!"],
  ["demo_host_maya", "demo_seeker_priya", 88, 14, "Great desk light, huge sofa and an easy handover. Maya answered every question within the hour.", "Priya was thoughtful from the first message. Olive approves."],
];

/** What testers used to see as test posts. Changed once, and only while the old words are still there. */
const OLD_TITLES = [
  { id: 53, was: "STAGING TEST · Hamburg May 17", title: "Beautiful old-build flat in Hamburg, high ceilings",
    summary: "Parquet floors, a long bath and a quiet bedroom.",
    description: "I'm away for a few weeks and would love someone to enjoy the flat. The living room gets the sun in the afternoon and the bedroom is quiet.\n\nThe kitchen has everything you need for a long breakfast.",
    photos: gallery("altbau", "main", "second", "kitchen", "bath"), night: 45, month: 980, dates: [14, 90] },
  { id: 56, was: "STAGING EMAIL QA · Hamburg studio", title: "Cosy studio in Hamburg, great for a short stay",
    summary: "Small, warm and easy to feel at home in.",
    description: "My studio is small and well laid out, with a comfortable bed, a sofa and a proper little kitchen.\n\nIt's a good base if you're in town for a week or two.",
    photos: gallery("studio", "main", "second", "kitchen", "bath"), night: 38, month: 760, dates: [10, 145] },
];
/** Boris's loft gets the photo Cleo's Hamburg home had (Boris, 31 Dec 2026). */
const LOFT = { id: 58, was: "83712b92-26de-4707-a125-67f08ac52acf", now: "uploads/u_cleo/763a6c89-a4e8-4b01-a917-ac8ae4f6f4c2.jpg" };

const OLD_NOTES = {
  demo_staging_berlin_noor: "I'm looking for a room in Berlin for two weeks, ideally near my friends in Wedding. I'm easy-going, I like cooking for others and I'm out during the day.",
  demo_staging_berlin_lea: "Ich komme für ein Theaterprojekt nach Berlin und suche für gut drei Wochen eine kleine Wohnung. Ich bin ruhig, zuverlässig und gieße gern deine Pflanzen.",
  demo_staging_berlin_sam: "I'm finishing a book and looking for a quiet room or flat in Berlin with a desk. I drink a lot of tea and make very little noise.",
};

/** Titles in the seekers' own words, short and long. Everyone else shows the automatic one, such as "Room or home in Hamburg". */
export const SEARCH_TITLES = {
  demo_seeker_emre: "Happy to fix what squeaks",
  demo_seeker_yuki: "Photographer looking for good light",
  demo_seeker_amara: "Nurse looking for kind flatmates",
  demo_seeker_rafael: "Un lugar tranquilo con plantas",
  demo_seeker_zoe: "Two friends and one quiet guitar",
  demo_seeker_kwame: "A table to draw at and trees nearby",
  demo_seeker_priya: "Desk, kettle, subway",
  demo_seeker_tomas: "Football coach who does the washing up",
  demo_seeker_mei: "Tiny flat near a good stationery shop",
  demo_staging_berlin_noor: "Room near my friends in Wedding",
  demo_staging_berlin_lea: "Kleine Wohnung für ein Theaterprojekt",
  demo_staging_berlin_sam: "Finishing my book with a desk and lots of tea",
};

/** Test accounts that have no Telegram username on purpose. */
const NO_USERNAME = ["u_hana", "u_ivo", "u_juno"];

/** Reviews by invented members that said they were test reviews, in the order they were written. */
const OLD_REVIEWS = [
  "Easy to talk to, on time and very tidy. I'd happily hand over my keys again.",
  "A lovely guest who left the kitchen cleaner than before and a kind note on the table.",
  "Everything went smoothly from the first message to the last day. Welcome back any time.",
];
/** A line about themselves for the older test accounts that had none. */
const MISSING_BIOS = {
  u_gil: "Lighting technician and patient cook. I'm often on tour and like my studio to be used.",
  u_ben: "Carpenter from Prenzlauer Berg. Strong coffee, old vinyl and creaky floorboards.",
};

async function replacePhotos(tx, listing, keys) {
  await tx`delete from listing_photos where listing_id = ${listing}`;
  const rows = keys.map((key, index) => ({ listing_id: listing, r2_key: key, sort_order: index, created_at: Date.now() }));
  await tx`insert into listing_photos ${tx(rows, "listing_id", "r2_key", "sort_order", "created_at")}`;
  // Framings belong to the photos they were chosen for.
  await tx`update listings set property_details = property_details - 'coverFraming' - 'photoFramings'
    where id = ${listing} and jsonb_typeof(property_details) = 'object'`;
}

async function addPerson(tx, { id, name, bio, answers = {} }, joinedDaysAgo) {
  const joined = new Date(Date.now() - joinedDaysAgo * DAY);
  const [added] = await tx`insert into users ${tx({
    id, name, bio, email: `${id}@users.telegram.invalid`, profile_answers: tx.json(answers),
    member_status: "member", id_check_status: "verified", id_checked_at: joined,
    community_activation_required: false, account_email_required: false,
    onboarding_profile_at: joined, house_rules_accepted_at: joined, onboarding_completed_at: joined, created_at: joined,
  })} on conflict do nothing returning id`;
  return Boolean(added);
}

async function addHome(tx, hostId, home, postedAt) {
  const place = { name: home.city, country: home.country };
  const [known] = await tx`select id from listing_cities where lower(name) = lower(${place.name}) and country = ${place.country} order by id limit 1`;
  const [city] = known ? [known] : await tx`insert into listing_cities ${tx({
    provider_id: `sample:${place.country}:${place.name}`, ...place, lat: home.centre[0], lng: home.centre[1],
  })} on conflict (provider_id) do update set name = excluded.name returning id`;
  const cents = value => value === null ? null : value * 100;
  const nightly = [cents(home.night), home.month === null ? null : Math.floor(cents(home.month) / 30)].filter(value => value !== null);
  const [lat, lng] = home.at;
  const now = today();
  const [listing] = await tx`insert into listings ${tx({
    host_id: hostId, title: home.title, summary: home.summary, description: home.description,
    address: `${home.area}, ${home.city}`, neighbourhood: home.area, city: home.city, city_id: city.id, country: home.country,
    currency: home.currency, lat, lng, location: `SRID=4326;POINT(${lng} ${lat})`, location_is_coarse: true,
    price_night_cents: cents(home.night), price_month_cents: cents(home.month), price_per_night_cents: Math.min(...nightly),
    room_type: home.type, flatmate_count: home.type === "shared" ? home.flatmates : null, max_guests: home.guests,
    furnishing: "Furnished", smoking_indoors: false, ...home.features,
    property_details: tx.json({ sizeSqm: home.sqm, bedrooms: home.bedrooms, furnishing: "Furnished", smoking: "Not allowed", floor: null, sharedLiving: null, amenities: [] }),
    utilities_included: true, utility_status: "included", mandatory_costs: "None", anmeldung: Boolean(home.anmeldung),
    swap_destination: home.swap ?? null, min_nights: home.minNights, open_ended_start_day: home.openFrom ? now + home.openFrom : null,
    status: "published", launch_entitled: true, availability_confirmed_at: new Date(postedAt), created_at: postedAt, updated_at: postedAt,
  })} returning id`;
  for (const [start, end] of home.blocks ?? []) {
    await tx`insert into availability_blocks (listing_id, start_day, end_day) values (${listing.id}, ${now + start}, ${now + end})`;
  }
  await replacePhotos(tx, listing.id, home.photos);
}

async function addSearch(tx, seekerId, search, postedAt) {
  const [start, end] = search.dates.map(day => today() + day);
  const [request] = await tx`insert into housing_requests ${tx({
    seeker_id: seekerId, city: search.city, country: search.country, currency: search.currency,
    city_lat: search.centre[0], city_lng: search.centre[1], note: search.note, check_in: start, check_out: end,
    max_budget_cents: search.budget * 100, budget_period: search.period, room_type: search.type, guests: search.guests,
    status: "open", launch_entitled: true, availability_confirmed_at: new Date(postedAt), created_at: postedAt, updated_at: postedAt,
  })} returning id`;
  await tx`insert into housing_request_periods (request_id, kind, ordinal, start_day, end_day)
    values (${request.id}, 'requested', 1, ${start}, ${end}) on conflict do nothing`;
}

async function addStay(tx, [host, guest, endedDaysAgo, nights, guestWrites, hostWrites]) {
  const [listing] = await tx`select id, title from listings where host_id = ${host} order by id limit 1`;
  if (!listing) return;
  const [{ id: arrangement }] = await tx`select gen_random_uuid() as id`;
  const end = today() - endedDaysAgo;
  const written = new Date((end + 3) * DAY);
  const [stay] = await tx`insert into stays ${tx({
    listing_id: listing.id, listing_title: listing.title, host_id: host, guest_id: guest, starts_on: end - nights, ends_on: end,
    arrangement_id: arrangement, review_requested_at: new Date(end * DAY), created_at: new Date((end - nights) * DAY),
  })} returning id`;
  for (const [author, subject, body] of [[guest, host, guestWrites], [host, guest, hostWrites]]) {
    await tx`insert into reviews ${tx({
      stay_id: stay.id, arrangement_id: arrangement, author_id: author, subject_id: subject, body,
      answers: tx.json(["yes", "yes", "yes", "yes"]), recommendation: "absolutely", published_at: written, created_at: written,
    })}`;
  }
}

/** The staging bot. "Say hello" to an invented member opens it, so it never reaches a stranger. */
async function botHandle() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return null;
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/getMe`, { signal: AbortSignal.timeout(10_000) });
    const name = (await response.json())?.result?.username;
    return typeof name === "string" && name ? `@${name}` : null;
  } catch {
    return null;
  }
}

export async function addStagingSampleHomes(sql) {
  const bot = await botHandle();
  const result = { people: 0, renamed: 0, helloToBot: 0, extended: 0, marked: 0 };
  await sql.begin(async tx => {
    const added = new Set();
    // Spread over the past weeks, so the newest posts aren't all from the same minute.
    for (const [index, person] of [...HOSTS, ...SEEKERS].entries()) {
      if (!await addPerson(tx, person, 140 + index * 3)) continue;
      added.add(person.id);
      const postedAt = Date.now() - (index * 31 + 5) * 3_600_000;
      if (person.home) await addHome(tx, person.id, person.home, postedAt);
      if (person.search) await addSearch(tx, person.id, person.search, postedAt);
    }
    result.people = added.size;
    for (const stay of STAYS) if (added.has(stay[0]) && added.has(stay[1])) await addStay(tx, stay);

    for (const home of OLD_TITLES) {
      const [found] = await tx`update listings set ${tx({
        title: home.title, summary: home.summary, description: home.description,
        fixed_stay_price: null, fixed_stay_cents: null, fixed_stay_start_day: null, fixed_stay_end_day: null,
        price_night_cents: home.night * 100, price_week_cents: null, price_month_cents: home.month * 100,
        price_per_night_cents: Math.floor(home.month * 100 / 30), utilities_included: true, utility_status: "included",
        mandatory_costs: "None", recurring_mandatory_cost: null, one_time_mandatory_cost_cents: null, open_ended_start_day: null,
      })} where id = ${home.id} and title = ${home.was} and host_id like 'u\\_%' returning id`;
      if (!found) continue;
      await replacePhotos(tx, home.id, home.photos);
      await tx`delete from flexible_days where listing_id = ${home.id}`;
      await tx`delete from availability_blocks where listing_id = ${home.id}`;
      await tx`insert into availability_blocks (listing_id, start_day, end_day) values (${home.id}, ${today() + home.dates[0]}, ${today() + home.dates[1]})`;
      await tx`update stays set listing_title = ${home.title} where listing_id = ${home.id}`;
      await tx`update stay_claims set listing_title = ${home.title} where listing_id = ${home.id}`;
      result.renamed++;
    }
    const [loft] = await tx`select listing_id from listing_photos where listing_id = ${LOFT.id} and r2_key like ${"%/" + LOFT.was + ".jpg"}`;
    if (loft) await replacePhotos(tx, LOFT.id, [LOFT.now]);
    await tx`update listings set title = 'Loft in the centre of Berlin' where id = ${LOFT.id} and title = 'Loft'`;
    // Every home names its neighbourhood, so that none is left over on Explore's map.
    await tx`update listings set neighbourhood = 'Mitte', address = 'Mitte, Berlin' where id = ${LOFT.id} and city = 'Berlin' and coalesce(neighbourhood, '') = ''`;

    // Boris: testers should see, quietly, which people are invented. Sentences only use the first word of a name.
    result.marked = (await tx`update users set name = trim(name) || ' (demo)' where id ~ '^(u|demo)_[a-z_]+$' and trim(name) <> '' and name not like '% (demo)' returning id`).length;
    for (const [seeker, title] of Object.entries(SEARCH_TITLES)) {
      await tx`update housing_requests set title = ${title} where seeker_id = ${seeker} and title is null`;
    }
    for (const [seeker, note] of Object.entries(OLD_NOTES)) {
      await tx`update housing_requests set note = ${note} where seeker_id = ${seeker} and (note like 'Fictional staging demo%' or note like 'Fiktives Staging%')`;
    }

    const oldReviews = await tx`select id from reviews where body like 'STAGING TEST%' and author_id ~ '^(u|demo)_[a-z_]+$' order by id`;
    for (const [index, { id }] of oldReviews.entries()) {
      await tx`update reviews set body = ${OLD_REVIEWS[index % OLD_REVIEWS.length]} where id = ${id}`;
    }
    for (const [id, bio] of Object.entries(MISSING_BIOS)) {
      await tx`update users set bio = ${bio} where id = ${id} and coalesce(btrim(bio), '') = ''`;
    }
    await tx`update listings set title = 'Top-floor flat near the river', description = null, summary = null
      where id = 55 and host_id = 'u_anna' and title like 'STAGING TEST%'`;

    // Homes of invented hosts get two more months when their dates run out, so searches keep finding them.
    const soon = await tx`select l.id, max(b.end_day) as last from listings l join availability_blocks b on b.listing_id = l.id
      where l.status = 'published' and l.host_id ~ '^(u|demo)_[a-z_]+$' and l.open_ended_start_day is null and l.fixed_stay_price is null
      group by l.id having max(b.end_day) < ${today() + 30}`;
    for (const { id, last } of soon) {
      const start = Math.max(last + 3, today() + 7);
      await tx`insert into availability_blocks (listing_id, start_day, end_day) values (${id}, ${start}, ${start + 60})`;
    }
    result.extended = soon.length;

    // Invented usernames can belong to real people.
    const reached = await tx`update users set telegram_handle = ${bot}
      where telegram_id is null and id ~ '^(u|demo)_[a-z_]+$' and telegram_handle is distinct from ${bot}
        and id <> all(${NO_USERNAME})
      returning id`;
    result.helloToBot = bot ? reached.length : 0;
  });
  return result;
}
