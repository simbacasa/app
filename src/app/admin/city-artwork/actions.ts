"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSql } from "@/db";
import { requireHqWrite, recordHqOutcome } from "@/lib/hq-session";
import { noticeGlobeCities } from "@/lib/noticeglobe";
import { noticeGlobeHubs, noticeGlobeHubFor, destinationKey } from "@/lib/noticeglobe-destination-rules";
import { enqueueCityArtwork } from "@/lib/city-artwork-jobs";
import { normaliseCityArtwork } from "@/lib/city-artwork-generator";

const page = "/admin/city-artwork";
const actions = ["review", "regenerate", "restore", "replace"];

export async function changeCityArtwork(form: FormData) {
  const admin = await requireHqWrite(true);
  const city = form.get("city");
  const action = form.get("operation");
  if (typeof city !== "string" || city.length > 90 || typeof action !== "string" || !actions.includes(action)) {
    redirect(`${page}?result=invalid`);
  }
  const db = getSql();
  const version = form.get("version");
  if ((action === "review" || action === "restore") &&
    (typeof version !== "string" || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(version))) {
    redirect(`${page}?result=invalid`);
  }
  let image: Buffer | undefined;
  if (action === "replace") {
    const file = form.get("artwork");
    if (!(file instanceof File) || !file.size || file.size > 768 * 1024) redirect(`${page}?result=invalid-image`);
    try {
      image = await normaliseCityArtwork(Buffer.from(await file.arrayBuffer()));
    } catch {
      redirect(`${page}?result=invalid-image`);
    }
  }

  const changed = await db.begin(async tx => {
    const [job] = await tx`select state from city_artwork_jobs where city_key = ${city} for update`;
    if (!job) return false;
    if (action === "regenerate") {
      if (job.state === "running") return false;
      await tx`update city_artwork_jobs set state = 'queued', error = null, attempts = 0, lease = null,
        next_attempt_at = now() where city_key = ${city}`;
      return true;
    }
    let selected = version as string;
    if (image) {
      selected = crypto.randomUUID();
      await tx`insert into city_artwork_versions (id, city_key, artwork, origin)
        values (${selected}, ${city}, ${image}, 'manual')`;
    } else {
      const [match] = await tx`select id from city_artwork_versions where city_key = ${city} and id = ${selected}::uuid`;
      if (!match) return false;
    }
    if (action === "review") {
      await tx`update city_artwork_versions set reviewed_at = now() where id = ${selected}::uuid`;
    } else {
      await tx`update city_artwork_jobs set active_version = ${selected}::uuid, state = 'ready', error = null, lease = null
        where city_key = ${city}`;
    }
    return true;
  });
  if (changed) await recordHqOutcome(admin.id, `city_artwork_${action}`, city);
  revalidatePath(page);
  revalidatePath("/");
  redirect(`${page}?result=${changed ? "saved" : "unavailable"}`);
}

export async function changeDestinationAssignment(form: FormData) {
  const admin = await requireHqWrite(true);
  const locationKey = form.get("location");
  const targetKey = form.get("destination");
  if (typeof locationKey !== "string" || typeof targetKey !== "string") redirect(`${page}?result=invalid-assignment`);
  const location = (await noticeGlobeCities()).find(place => destinationKey(place) === locationKey);
  const destination = noticeGlobeHubs.find(place => destinationKey(place) === targetKey);
  if (!location || (targetKey && targetKey !== locationKey && destination?.country !== location.country)) {
    redirect(`${page}?result=invalid-assignment`);
  }
  const db = getSql();
  if (targetKey) {
    await db`insert into noticeglobe_destination_assignments (location_key, destination_key)
      values (${locationKey}, ${targetKey}) on conflict (location_key) do update set destination_key = excluded.destination_key`;
  } else {
    await db`delete from noticeglobe_destination_assignments where location_key = ${locationKey}`;
  }
  if (process.env.CITY_ARTWORK_GENERATION_ENABLED === "true" && (location.homes || location.searches)) {
    const hub = noticeGlobeHubFor(location, new Map(targetKey ? [[locationKey, targetKey]] : []), location.canonicalCentre);
    if (hub) await enqueueCityArtwork(hub)
      .catch(() => console.error("Could not queue destination artwork", { locationKey }));
  }
  await recordHqOutcome(admin.id, "noticeglobe_destination_assignment", locationKey);
  revalidatePath(page);
  revalidatePath("/");
  revalidatePath("/explore");
  redirect(`${page}?result=assignment-saved`);
}
