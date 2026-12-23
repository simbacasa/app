import { getSql } from "@/db";
import { cityArtwork } from "@/components/noticeglobe/city-registry";
import { noticeGlobeCityKey } from "./noticeglobe-featured";
import { noticeGlobeDestinations, noticeGlobeDestinationOverrides } from "./noticeglobe-destinations";
import { noticeGlobeHubFor } from "./noticeglobe-destination-rules";
import { generateCityArtwork } from "./city-artwork-generator";

type City = { name: string; country: string; lat: number; lng: number };
const maxAttempts = 3;
const dailyLimit = 1;
const monthlyLimit = 20;
const placeName = /^[\p{L}\p{M}\p{N} .’'()-]{1,80}$/u;

export function cityArtworkIdentity(city: City) {
  const name = city.name.trim().normalize("NFC");
  const country = city.country.toUpperCase();
  if (!placeName.test(name) || !/^[A-Z]{2}$/.test(country)
    || !Number.isFinite(city.lat) || Math.abs(city.lat) > 90
    || !Number.isFinite(city.lng) || Math.abs(city.lng) > 180
    || cityArtwork(name, country, city.lat, city.lng).landmark) return null;
  return { ...city, name, country, key: noticeGlobeCityKey(name, country) };
}

export async function enqueueCityArtwork(city: City) {
  const identity = cityArtworkIdentity(city);
  if (!identity) return;
  await getSql()`
    insert into city_artwork_jobs (city_key, name, country, lat, lng)
    values (${identity.key}, ${identity.name}, ${identity.country}, ${identity.lat}, ${identity.lng})
    on conflict (city_key) do nothing
  `;
}

export async function enqueueArtworkForPost(kind: "offer" | "search", id: number) {
  if (process.env.CITY_ARTWORK_GENERATION_ENABLED !== "true") return;
  try {
    const db = getSql();
    const [city] = kind === "offer" ? await db<City[]>`
      select l.city as name, l.country, c.lat, c.lng from listings l
      join listing_cities c on c.id = l.city_id where l.id = ${id} and l.status = 'published'
    ` : await db<City[]>`
      select city as name, country, city_lat as lat, city_lng as lng
      from housing_requests where id = ${id}
    `;
    if (!city) return;
    const destination = noticeGlobeHubFor(city, await noticeGlobeDestinationOverrides());
    if (!destination) return;
    await enqueueCityArtwork(destination);
    const identity = cityArtworkIdentity(destination);
    const key = process.env.CITY_ARTWORK_OPENAI_API_KEY;
    if (identity && key) await processCityArtwork(key, generateCityArtwork, identity.key);
  } catch {
    // The recurring worker also discovers live cities, so a failed enqueue can recover.
    console.error("Could not enqueue NoticeGlobe artwork", { kind, id });
  }
}

export async function activeCityArtwork(city: City) {
  const identity = cityArtworkIdentity(city);
  if (!identity) return undefined;
  try {
    const [row] = await getSql()`select active_version from city_artwork_jobs where city_key = ${identity.key}`;
    return row?.active_version ? `/api/city-artwork/${row.active_version}` : undefined;
  } catch {
    return undefined;
  }
}

export async function processCityArtwork(
  key: string, generate: typeof generateCityArtwork = generateCityArtwork, cityKey: string | null = null, activeKeys: string[] | null = null,
) {
  const db = getSql();
  const lease = crypto.randomUUID();
  const job = await db.begin(async tx => {
    await tx`
      update city_artwork_jobs set state = 'failed', lease = null, error = 'Worker lease expired.'
      where state = 'running' and next_attempt_at <= now() and attempts >= ${maxAttempts}
    `;
    const [candidate] = await tx<({ city_key: string; attempts: number } & City)[]>`
      select city_key, name, country, lat, lng, attempts from city_artwork_jobs
      where state in ('queued', 'running') and next_attempt_at <= now() and attempts < ${maxAttempts}
        and (${cityKey}::text is null or city_key = ${cityKey})
        and (${activeKeys}::text[] is null or city_key = any(${activeKeys}::text[]))
      order by next_attempt_at, city_key limit 1 for update skip locked
    `;
    if (!candidate) return null;
    const [time] = await tx`
      select to_char(now() at time zone 'UTC', 'YYYY-MM-DD') as day,
             to_char(now() at time zone 'UTC', 'YYYY-MM') as month
    `;
    // Reserve capacity before sending any paid request, including requests that later fail.
    for (const [period, limit] of [[time.month, monthlyLimit], [time.day, dailyLimit]] as const) {
      const [budget] = await tx`
        insert into city_artwork_budget(period, attempts) values (${period}, 0)
        on conflict (period) do update set attempts = city_artwork_budget.attempts returning attempts
      `;
      if (budget.attempts >= limit) return null;
    }
    await tx`update city_artwork_budget set attempts = attempts + 1 where period in (${time.month}, ${time.day})`;
    await tx`
      update city_artwork_jobs set state = 'running', attempts = attempts + 1,
        lease = ${lease}, next_attempt_at = now() + interval '10 minutes' where city_key = ${candidate.city_key}
    `;
    return candidate;
  });
  if (!job) return "idle";

  try {
    const image = await generate({ name: job.name, country: job.country }, key);
    return await db.begin(async tx => {
      const [current] = await tx`
        select city_key from city_artwork_jobs where city_key = ${job.city_key} and lease = ${lease} for update
      `;
      if (!current) return "superseded";
      const version = crypto.randomUUID();
      await tx`insert into city_artwork_versions (id, city_key, artwork, origin)
        values (${version}, ${job.city_key}, ${image}, 'generated')`;
      await tx`update city_artwork_jobs set active_version = ${version}, lease = null, error = null, state = 'ready'
        where city_key = ${job.city_key}`;
      return "published";
    });
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 250) : "Artwork generation failed.";
    const state = job.attempts + 1 >= maxAttempts ? "failed" : "queued";
    await db`update city_artwork_jobs set state = ${state}, next_attempt_at = now() + interval '1 day',
      lease = null, error = ${message} where city_key = ${job.city_key} and lease = ${lease}`;
    console.error("NoticeGlobe artwork generation failed", { city: job.city_key, state });
    return state === "failed" ? "failed" : "retry";
  }
}

export async function runCityArtworkJobs() {
  const key = process.env.CITY_ARTWORK_OPENAI_API_KEY;
  if (process.env.CITY_ARTWORK_GENERATION_ENABLED !== "true") return "disabled";
  if (!key) throw new Error("Missing City Artwork provider configuration.");
  // Recover cities missed after a process interruption and backfill existing active posts.
  const destinations = (await noticeGlobeDestinations()).filter(place => place.homes || place.searches);
  for (const destination of destinations) await enqueueCityArtwork(destination);
  const keys = destinations.flatMap(destination => cityArtworkIdentity(destination)?.key ?? []);
  return keys.length ? processCityArtwork(key, generateCityArtwork, null, keys) : "idle";
}
