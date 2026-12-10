/**
 * Which topic of the SimbaCasa Telegram group a post goes to (Ezequiel,
 * 10 Dec 2026): homes and searches go to the topic for their place; Berlin is
 * split by length of stay. A home swap is also posted in "Home Swapping".
 * See docs/DECISIONS.md, "Where posts go on Telegram".
 *
 * The topics mirror the real group. Their ids differ per group, so they're
 * set in the environment:
 *   TELEGRAM_TOPICS = {"berlin-short": 12, "berlin-mid": 14, …, "home-swapping": 40}
 * A topic that isn't set falls back to TELEGRAM_LISTINGS_TOPIC_ID (one topic
 * for everything, as before); a swap is posted twice only once
 * "home-swapping" is set.
 */
import { todayInBerlin } from "./dates";

export const TOPICS = {
  "berlin-short": "Berlin short term (up to 3 months)",
  "berlin-mid": "Berlin mid term (3-6 months)",
  "berlin-long": "Berlin long term (6 months+)",
  "germany": "Germany (not Berlin)",
  "mexico": "CDMX / Mexico",
  "brazil": "Rio / Brazil",
  "portugal": "Lisboa / Portugal",
  "us-east": "NYC, Miami etc. / East Coast",
  "us-west": "LA, SF, etc. / West Coast USA",
  "france": "Paris / France",
  "spain": "Barcelona, Madrid / Spain Mainland",
  "balearics": "Balearic Islands - Ibiza, Mallorca, etc.",
  "canaries": "Canary Islands",
  "south-africa": "Cape Town / South Africa",
  "uk": "London / Great Britain",
  "italy": "Rome, Miland etc. / Italy",
  "netherlands": "Amsterdam / Netherlands",
  "switzerland": "Zürich / Switzerland",
  "greece": "Athens / Greece",
  "austria": "Vienna / Austria",
  "nordics": "Nordics - Stockholm, Copenhagen, Oslo, Helsinki and Reykjavik",
  "bali": "Bali",
  "others": "Others",
  "home-swapping": "Home Swapping",
} as const;

export type TopicKey = keyof typeof TOPICS;

const BY_COUNTRY: Record<string, TopicKey> = {
  MX: "mexico", BR: "brazil", PT: "portugal", FR: "france", ZA: "south-africa", GB: "uk", IT: "italy",
  NL: "netherlands", CH: "switzerland", GR: "greece", AT: "austria",
  SE: "nordics", DK: "nordics", NO: "nordics", FI: "nordics", IS: "nordics",
};

const inBox = (lat: number, lng: number, [s, w, n, e]: [number, number, number, number]) =>
  lat >= s && lat <= n && lng >= w && lng <= e;
const BALEARICS: [number, number, number, number] = [38.5, 1.0, 40.2, 4.6];
const BALI: [number, number, number, number] = [-9.0, 114.4, -7.9, 115.8];
const CANARIES: [number, number, number, number] = [27.4, -18.4, 29.6, -13.2];
/** East of here counts as the US East Coast; west of it, the West Coast. */
const US_EAST_OF_LNG = -100;

export interface Place { country: string; city: string; lat: number; lng: number }

/** The topic for a place. `nights` (the length of stay) only matters in Berlin. */
export function topicFor(place: Place, nights: number): TopicKey {
  const { country, city, lat, lng } = place;
  if (country === "DE") {
    if (city.trim().toLowerCase() !== "berlin") return "germany";
    return nights <= 92 ? "berlin-short" : nights <= 183 ? "berlin-mid" : "berlin-long";
  }
  if (country === "ES") {
    if (inBox(lat, lng, BALEARICS)) return "balearics";
    return inBox(lat, lng, CANARIES) ? "canaries" : "spain";
  }
  if (country === "US") return lng > US_EAST_OF_LNG ? "us-east" : "us-west";
  if (country === "ID") return inBox(lat, lng, BALI) ? "bali" : "others";
  return BY_COUNTRY[country] ?? "others";
}

/** The longest stay an offer has free from today, in nights. */
export function longestStay(blocks: { startDay: number; endDay: number }[], today = todayInBerlin()): number {
  return Math.max(0, ...blocks.map((b) => b.endDay - Math.max(b.startDay, today)));
}

/** The topic ids set for this group, from TELEGRAM_TOPICS. */
export function topicIds(env: Record<string, string | undefined> = process.env): Partial<Record<TopicKey, number>> {
  const raw = env.TELEGRAM_TOPICS?.trim();
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(parsed)
      .filter(([key, id]) => key in TOPICS && Number.isInteger(id) && (id as number) > 0)) as Partial<Record<TopicKey, number>>;
  } catch {
    console.warn("TELEGRAM_TOPICS isn't valid JSON; posting everything to TELEGRAM_LISTINGS_TOPIC_ID.");
    return {};
  }
}

/** The topic id to post in: the place's own topic, else the single listings topic, else none. */
export function topicId(key: TopicKey, env: Record<string, string | undefined> = process.env): number | null {
  const id = topicIds(env)[key];
  if (id) return id;
  const fallback = Number(env.TELEGRAM_LISTINGS_TOPIC_ID);
  return Number.isInteger(fallback) && fallback > 0 ? fallback : null;
}

/** The "Home Swapping" topic id, or null when it isn't set (then swaps are posted once). */
export function swapTopicId(env: Record<string, string | undefined> = process.env): number | null {
  return topicIds(env)["home-swapping"] ?? null;
}
