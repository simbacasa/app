import { and, count, eq, gte, lt } from "drizzle-orm";
import { getDb } from "@/db";
import { housingRequests, listings, users } from "@/db/schema";
import { escapeHtml, siteUrl } from "./bot";
import { liveOfferFilter, liveSearchFilter } from "./post-discovery";
import { offerTarget, syncTelegramPost } from "./telegram-posts";

type CityCount = { city: string; country: string; count: number };

export function publicationSummaryText(offers: CityCount[], searches: CityCount[]) {
  const cities = new Map<string, { city: string; country: string; homes: number; searches: number }>();
  for (const [kind, rows] of [["homes", offers], ["searches", searches]] as const) {
    for (const { city, country, count } of rows) {
      const key = `${country}:${city.trim().toLowerCase()}`;
      const entry = cities.get(key) ?? { city, country, homes: 0, searches: 0 };
      entry[kind] += count;
      cities.set(key, entry);
    }
  }
  if (!cities.size) return null;
  const lines = [...cities.values()].sort((a, b) =>
    b.homes + b.searches - a.homes - a.searches || a.city.localeCompare(b.city) || a.country.localeCompare(b.country));
  return ["<b>What's new on SimbaCasa? ☀️</b>", "", ...lines.map(({ city, country, homes, searches }) => {
    const flag = /^[A-Z]{2}$/.test(country)
      ? String.fromCodePoint(...Array.from(country, letter => 127397 + letter.charCodeAt(0))) + " "
      : "";
    return `${flag}${escapeHtml(city)} — ${homes} new ${homes === 1 ? "home" : "homes"} · ${searches} new ${searches === 1 ? "search" : "searches"}`;
  })].join("\n");
}

/** The existing daily job reports the previous complete UTC day. Edits and restorations keep their original creation times. */
export async function sendDailyPublicationSummary(now = new Date()) {
  const target = offerTarget();
  if (!target) return "skipped";
  const day = now.toISOString().slice(0, 10);
  const end = Date.parse(day);
  const start = end - 86_400_000;
  const db = getDb();
  const [offers, searches] = await Promise.all([
    db.select({ city: listings.city, country: listings.country, count: count() })
      .from(listings).innerJoin(users, eq(listings.hostId, users.id))
      .where(and(liveOfferFilter(), gte(listings.createdAt, start), lt(listings.createdAt, end)))
      .groupBy(listings.city, listings.country),
    db.select({ city: housingRequests.city, country: housingRequests.country, count: count() })
      .from(housingRequests).innerJoin(users, eq(housingRequests.seekerId, users.id))
      .where(and(liveSearchFilter(), gte(housingRequests.createdAt, start), lt(housingRequests.createdAt, end)))
      .groupBy(housingRequests.city, housingRequests.country),
  ]);
  const text = publicationSummaryText(offers, searches);
  if (!text) return "empty";
  return syncTelegramPost(`digest:${Number(day.replaceAll("-", ""))}`, text, target,
    { text: "Explore SimbaCasa", url: siteUrl("/explore") });
}
