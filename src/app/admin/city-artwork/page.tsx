import { getSql } from "@/db";
import { CityPostcard } from "@/components/noticeglobe/city-postcard";
import { hqCanWrite, hqPageAdmin } from "@/lib/hq-session";
import { noticeGlobeCities } from "@/lib/noticeglobe";
import { noticeGlobeDestinationOverrides } from "@/lib/noticeglobe-destinations";
import { noticeGlobeHubs, noticeGlobeHubFor, destinationKey } from "@/lib/noticeglobe-destination-rules";
import { changeCityArtwork, changeDestinationAssignment } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Destination Artwork · SimbaCasa HQ" };

const feedback: Record<string, string> = {
  saved: "Destination artwork updated.",
  "assignment-saved": "Destination assignment saved.",
  "invalid-assignment": "Choose an active location and a destination in the same country.",
  unavailable: "This action is unavailable. Refresh and try again.",
  invalid: "Choose an artwork version.",
  "invalid-image": "Choose a transparent 3:1 PNG or WebP up to 768 KB, with clear sky and a filled foreground.",
};

export default async function CityArtworkPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const admin = await hqPageAdmin(true);
  const { result } = await searchParams;
  const db = getSql();
  const jobs = await db`select * from city_artwork_jobs order by name, country`;
  const versions = await db`select id, city_key, origin, reviewed_at, created_at from city_artwork_versions order by created_at desc`;
  const canWrite = hqCanWrite(admin);
  const locations = canWrite ? await noticeGlobeCities() : [];
  const overrides = canWrite ? await noticeGlobeDestinationOverrides() : new Map<string, string>();

  return <section className="space-y-5 p-4 sm:p-6">
    <h1 className="v6-h1">Destination Artwork</h1>
    <p>{process.env.CITY_ARTWORK_GENERATION_ENABLED === "true" ? "Automatic generation enabled." : "Automatic generation paused."}</p>
    {result && Object.hasOwn(feedback, result) && <p role="status">{feedback[result]}</p>}
    {canWrite && <details className="space-y-3 border border-petrol bg-paper p-4">
      <summary className="cursor-pointer font-retro">Destination assignments</summary>
      <p className="text-sm">Choose a destination for an active location or keep it in Explore only. Listing locations stay as entered.</p>
      {locations.map(location => {
        const key = destinationKey(location);
        const targets = noticeGlobeHubs.filter(place => place.country === location.country && destinationKey(place) !== key);
        const hasHub = noticeGlobeHubs.some(place => destinationKey(place) === key);
        if (hasHub && !targets.length) return null;
        return <form key={key} action={changeDestinationAssignment} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="location" value={key} />
          <label className="grid gap-1 text-sm">{location.name}, {location.country}
            <select className="field" name="destination" defaultValue={overrides.get(key) ?? ""}>
              <option value="">Automatic · {noticeGlobeHubFor(location, new Map(), location.canonicalCentre)?.name ?? "Explore only"}</option>
              {!hasHub && <option value={key}>Explore only</option>}
              {targets.map(place => <option key={destinationKey(place)} value={destinationKey(place)}>{place.name}</option>)}
            </select>
          </label>
          <button type="submit" className="btn btn-secondary">Save assignment</button>
        </form>;
      })}
    </details>}
    {jobs.length === 0 && <p>No destination artwork jobs yet.</p>}
    {jobs.map(job => <article key={job.city_key} className="space-y-3 border border-petrol bg-paper p-4">
      <h2 className="v6-h2">{job.name}, {job.country}</h2>
      <p className="text-sm">{job.state} · {job.attempts} attempts{job.error ? ` · ${job.error}` : ""}</p>
      <div className="max-w-xl">
        <CityPostcard name={job.name} country={job.country} lat={job.lat} lng={job.lng} compact={false}
          neutralFallback artworkUrl={job.active_version ? `/api/city-artwork/${job.active_version}` : undefined} />
      </div>
      {canWrite && <form action={changeCityArtwork} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="city" value={job.city_key} />
        <button className="btn btn-secondary" name="operation" value="regenerate" disabled={job.state === "running"}>Regenerate</button>
        <label className="grid gap-1 text-sm">Replacement panorama
          <input type="file" name="artwork" accept="image/png,image/webp" className="max-w-full" />
        </label>
        <button className="btn btn-secondary" name="operation" value="replace">Replace artwork</button>
      </form>}
      {versions.filter(version => version.city_key === job.city_key).map(version => <details key={version.id}>
        <summary className="cursor-pointer">
          {new Date(version.created_at).toLocaleString("en-GB", { timeZone: "UTC" })} UTC · {version.origin}
          {version.id === job.active_version ? " · Current" : ""}
          {version.reviewed_at ? " · Reviewed" : ""}
        </summary>
        <div className="my-2 max-w-xl">
          <CityPostcard name={job.name} country={job.country} lat={job.lat} lng={job.lng} compact={false}
            paused neutralFallback artworkUrl={`/api/city-artwork/${version.id}`} />
        </div>
        {canWrite && <form action={changeCityArtwork} className="flex flex-wrap gap-2">
          <input type="hidden" name="city" value={job.city_key} />
          <input type="hidden" name="version" value={version.id} />
          <button className="btn btn-secondary" name="operation" value="review" disabled={Boolean(version.reviewed_at)}>Mark reviewed</button>
          <button className="btn btn-secondary" name="operation" value="restore" disabled={version.id === job.active_version}>Restore version</button>
        </form>}
      </details>)}
    </article>)}
  </section>;
}
