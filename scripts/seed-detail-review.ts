/** Add fictional, independently owned listings and paired reviews to a loopback-only database. */
import { eq } from "drizzle-orm";
import { getDb, getSql } from "../src/db";
import { housingRequests, listings, stays, users } from "../src/db/schema";
import { fromDayNumber, todayInBerlin } from "../src/lib/dates";
import { publishedExperiences, submitExperience } from "../src/lib/home-sharing-experiences";
import { saveListing } from "../src/lib/listings";
import { emptyPropertyDetails, type PropertyDetails } from "../src/lib/property-details";
import { saveRequest } from "../src/lib/requests";
import { listingSchema, requestSchema } from "../src/lib/validation";
import { seedRefusal } from "../src/lib/seed-guard";
import { sampleListingPhotos } from "./sample-listing-photos";

const url = process.env.DATABASE_URL;
const refusal = seedRefusal(url, { VERCEL_ENV: process.env.VERCEL_ENV, APP_ENV: process.env.APP_ENV });
if (!url || refusal) throw new Error(refusal ?? "Local database required.");

const db = getDb();
const today = todayInBerlin();
const date = (offset: number) => fromDayNumber(today + offset);
const periods = (ranges: [number, number][]) => ranges.map(([start, end]) => ({ start: date(start), end: date(end) }));

const offers = [
  {
    key: "canal", name: "Emilia Roth", area: "Kreuzberg", title: "Canal-side studio for a January sublet",
    story: "I’ll be away for three weeks working on a theatre production. The studio overlooks the canal and gets lovely afternoon light. Feel free to use the records and the coffee grinder.",
    room: "whole_flat", price: { week: 31500 }, dates: [[17, 38]], min: 7, max: 21, guests: 2,
    utility: "included", property: { sizeSqm: 38, furnishing: "Furnished", floor: "2", amenities: ["wifi", "workspace", "washer"] },
  },
  {
    key: "quiet", name: "Jonas Klein", area: "Schöneberg", title: "Furnished flat near Akazienstraße",
    story: "I’m spending spring with family in Bremen. There’s a proper kitchen table, a sunny sofa and a small balcony where I start most mornings. The building is quiet after ten.",
    room: "whole_flat", price: { month: 105000 }, dates: [[40, 174]], min: 28, max: 125, guests: 2,
    utility: "partly_included", costs: "€38 per month for electricity. Heat, water and internet are included.",
    anmeldung: true, property: { sizeSqm: 61, furnishing: "Furnished", floor: "3", amenities: ["wifi", "workspace", "elevator", "balcony", "dishwasher"], featureFlags: { stepFreeEntrance: false } },
  },
  {
    key: "shared", name: "Mara Vogel", area: "Neukölln", title: "Furnished room in a calm shared home",
    story: "You’ll share the kitchen with two friends who work in film and teaching. We cook together on Wednesdays when everyone’s around. A cat lives here, so please keep that in mind.",
    room: "shared", price: { month: 55000 }, dates: [[28, 132]], min: 21, guests: 1, flatmates: 2,
    utility: "included", flinta: true, pets: true, anmeldung: true,
    property: { sizeSqm: 17, furnishing: "Furnished", sharedLiving: "Two flatmates, shared kitchen and bath.", amenities: ["wifi", "washer"], featureFlags: { elevator: false, stepFreeEntrance: false } },
  },
  {
    key: "two-periods", name: "Aylin Demir", area: "Moabit", title: "A bright home near the Spree, available twice",
    story: "I’m travelling for two separate jobs. The flat is free for both trips, with a week in between when I’ll be home. There’s a deep bath, a desk by the window and good bakeries around the corner.",
    room: "whole_flat", price: { week: 35000 }, dates: [[20, 39], [48, 76]], min: 7, max: 28, guests: 2,
    utility: "partly_included", costs: "€25 once for the building’s end-of-stay cleaning. Electricity is metered.",
    property: { sizeSqm: 54, furnishing: "Partly furnished", amenities: ["wifi", "workspace", "bathtub", "washer"], featureFlags: { elevator: false } },
  },
  {
    key: "fixed", name: "Samir Haddad", area: "Friedrichshain", title: "A flat for the whole festival fortnight",
    story: "I’m lending my flat for the whole period while I’m on tour. It has a good sofa to come back to after a late night, a big shower and space for two people to eat together.",
    room: "whole_flat", price: { total: 69000 }, dates: [[57, 71]], guests: 2,
    utility: "included", property: { sizeSqm: 46, furnishing: "Furnished", amenities: ["wifi", "dishwasher", "stepFreeEntrance"] },
  },
  {
    key: "minimal", name: "Nina Weiss", area: "Wedding", title: "Small room near Leopoldplatz",
    story: "A quiet room for a short visit. The U-Bahn and a weekly market are a few minutes away.",
    room: "shared", price: { night: 2800 }, dates: [[9, 28]], guests: 1,
  },
] satisfies {
  key: string; name: string; area: string; title: string; story: string;
  room: "shared" | "whole_flat"; price: Partial<Record<"night" | "week" | "month" | "total", number>>;
  dates: [number, number][]; min?: number; max?: number; guests: number; flatmates?: number;
  utility?: "included" | "partly_included"; costs?: string; anmeldung?: boolean; flinta?: boolean;
  pets?: boolean; property?: Partial<PropertyDetails>;
}[];

const searches = [
  { key: "theatre", name: "Liv Meyer", areas: ["Kreuzberg", "Neukölln"], dates: [[17, 38]], budget: 110000, unit: "total", note: "I’m rehearsing with a small theatre company. I’d love a quiet place to read through my lines and a table where I can work during the day." },
  { key: "research", name: "Oscar Silva", areas: ["Schöneberg", "Moabit", "Wedding"], dates: [[42, 139]], budget: 125000, unit: "month", flexible: true, anmeldung: true, note: "I’m in Berlin for a research placement and can move a week either way. Anmeldung and a reliable desk matter more to me than being in the centre." },
  { key: "festival", name: "Ari Santos", areas: ["Friedrichshain", "Kreuzberg"], dates: [[57, 71]], budget: 39000, unit: "week", note: "My partner and I are coming for the festival. We’re looking for an easy base with Wi-Fi and somewhere to make breakfast." },
  { key: "training", name: "Lea Yilmaz", areas: ["Moabit", "Wedding"], dates: [[20, 31], [51, 65]], budget: 4900, unit: "night", flexible: true, note: "I’m back in Berlin for two training blocks. I’m happy with a room or a small flat and can move the dates a little if needed." },
] satisfies { key: string; name: string; areas: string[]; dates: [number, number][]; budget: number;
  unit: "night" | "week" | "month" | "total"; flexible?: boolean; anmeldung?: boolean; note: string }[];

async function member(id: string, name: string, index: number, contact = false) {
  const now = new Date();
  const portraits = ["portrait-street", "portrait-fridge", "portrait-window"];
  const profileAnswers = {
    perfectSunday: ["An early swim, the market, then dinner with friends.", "Coffee on the balcony, a long bike ride and a book.", "A slow breakfast and a pot of something simmering all afternoon."][index % 3],
    essentialItem: ["My stovetop coffee pot. It has travelled through four flats.", "My reading lamp. The warm light makes any room feel familiar.", "A little speaker for cooking playlists."][index % 3],
    homeSuperpower: ["Turning whatever is left in the fridge into dinner.", "Getting impossible houseplants to thrive.", "Making a small room feel welcoming."][index % 3],
    homeName: ["The Sunday Kitchen", "The Little Lantern", "The Window Seat"][index % 3],
    littleJoy: ["An open window while the kettle boils.", "Finding a bakery that remembers my order.", "The sound of someone coming home."][index % 3],
  };
  await db.insert(users).values({
    id, name, email: `${id}@example.invalid`, emailVerified: true,
    image: `/samples/${portraits[index % portraits.length]}.jpg`,
    bio: `Fictional member for the local home-sharing preview. I’m ${name.split(" ")[0]}. Around Berlin you’ll usually find me at a market, by the water or sharing a meal with friends.`,
    profileAnswers,
    memberStatus: "member", idCheckStatus: "verified", idCheckedAt: now,
    onboardingProfileAt: now, houseRulesAcceptedAt: now, onboardingCompletedAt: now,
    // Existing public test destination. Never send a message from this script.
    telegramHandle: contact ? "telegram" : null,
  }).onConflictDoUpdate({ target: users.id, set: { profileAnswers } });
}

async function main() {
  let reviewed: { id: number; host: string; title: string } | undefined;
  for (const [index, offer] of offers.entries()) {
    const host = `demo_detail_host_${offer.key}`;
    await member(host, offer.name, index, offer.key === "canal");
    const [existing] = await db.select({ id: listings.id }).from(listings).where(eq(listings.hostId, host)).limit(1);
    const blocks = periods(offer.dates);
    const photoKeys = sampleListingPhotos(offer.title, offer.room).slice(0, offer.key === "minimal" ? 1 : 4);
    const input = listingSchema.parse({
      title: offer.title, description: offer.story, address: `${offer.area}, Berlin`, lat: null, lng: null,
      publicLocation: { city: "Berlin", country: "DE", providerId: "osm:R:62422", neighbourhood: offer.area },
      fixedStayCents: offer.price.total ?? null, priceNightCents: offer.price.night ?? null,
      priceWeekCents: offer.price.week ?? null, priceMonthCents: offer.price.month ?? null,
      roomType: offer.room, flatmateCount: offer.flatmates ?? null, maxGuests: offer.guests,
      flintaOnly: offer.flinta ?? false, anmeldung: offer.anmeldung ?? false, petsAllowed: offer.pets ?? false,
      utilityStatus: offer.utility ?? "included", mandatoryCosts: offer.costs ?? "None", depositCents: 0,
      propertyDetails: offer.property ? { ...emptyPropertyDetails, ...offer.property } : null,
      minNights: offer.min ?? null, maxNights: offer.max ?? null, blocks, photoKeys,
      flexibleDays: offer.key === "two-periods" ? [date(75)] : [],
    });
    const id = existing?.id ?? await db.transaction(tx => saveListing(input, {
      city: "Berlin", country: "DE", lat: 52.52, lng: 13.405,
      publicLocation: { cityProviderId: "osm:R:62422", cityLat: 52.52, cityLng: 13.405, neighbourhood: offer.area },
    }, host, undefined, tx));
    if (offer.key === "canal") reviewed = { id, host, title: offer.title };
    console.log(`Offer ${offer.key}: /listing/${id}`);
  }
  for (const [index, search] of searches.entries()) {
    const seeker = `demo_detail_guest_${search.key}`;
    await member(seeker, search.name, index + 1);
    const [existing] = await db.select({ id: housingRequests.id }).from(housingRequests).where(eq(housingRequests.seekerId, seeker)).limit(1);
    const ranges = periods(search.dates);
    const input = requestSchema.parse({
      city: "Berlin", country: "DE", cityLat: 52.52, cityLng: 13.405, areas: search.areas,
      checkIn: ranges[0].start, checkOut: ranges[0].end, requestedPeriods: ranges,
      datesFlexible: search.flexible ?? false, note: search.note, roomType: search.key === "training" ? "either" : "whole_flat",
      guests: search.key === "festival" ? 2 : 1, withChildren: false, withPets: false, flintaOnly: false,
      needsAnmeldung: search.anmeldung ?? false, maxBudgetCents: search.budget, budgetPeriod: search.unit,
      matchNotificationMode: "off", preferredAmenities: search.anmeldung ? ["wifi", "workspace"] : ["wifi"],
    });
    const id = existing?.id ?? await db.transaction(tx => saveRequest(input, seeker, tx));
    console.log(`Search ${search.key}: /requests/${id}`);
  }
  if (!reviewed) throw new Error("Missing reviewed home.");
  const reflections = [
    ["theatre", "absolutely", "A lovely sunny desk and a warm welcome. The canal walks made the mornings."],
    ["research", "maybe", "Everything matched the description. I’d choose somewhere a little quieter next time."],
    ["festival", "no", "The check-in time changed twice, which made arriving after the festival difficult."],
  ] as const;
  for (const [index, [guestKey, recommendation, body]] of reflections.entries()) {
    const arrangement = `416b8a10-c234-4ad0-9000-00000000000${index + 1}`;
    const guest = `demo_detail_guest_${guestKey}`;
    const [existing] = await db.select({ id: stays.id }).from(stays).where(eq(stays.arrangementId, arrangement)).limit(1);
    if (!existing) await db.insert(stays).values({
      listingId: reviewed.id, listingTitle: reviewed.title, hostId: reviewed.host, guestId: guest, arrangementId: arrangement,
      startsOn: today - 10 + index, endsOn: today - 8 + index, reviewRequestedAt: new Date(),
    });
    const guestResult = await submitExperience(arrangement, guest, { answers: ["yes", "yes", index === 2 ? "partly" : "yes", "yes"], recommendation, body });
    if (guestResult !== "waiting" && guestResult !== "published" && guestResult !== "closed") throw new Error(`Fixture review: ${guestResult}`);
    const hostResult = await submitExperience(arrangement, reviewed.host, {
      answers: ["yes", "yes", "yes", "yes"], recommendation: "absolutely", body: "The home was left tidy and our arrangements were respected.",
    });
    if (hostResult !== "published" && hostResult !== "closed") throw new Error(`Fixture review: ${hostResult}`);
  }
  const visible = await publishedExperiences(reviewed.host, reviewed.id);
  if (new Set(visible.map(review => review.recommendation)).size !== 3) throw new Error("Expected three published recommendation categories.");
  console.log(`Verified ${visible.length} published guest experiences through the shared review flow.`);
}

main().finally(() => getSql().end()).catch((error: unknown) => { console.error(error); process.exitCode = 1; });
