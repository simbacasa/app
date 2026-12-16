"use client";

import { useState } from "react";
import { publicFeaturedDestinations } from "@/lib/noticeglobe-featured";
import { CityPostcard } from "./city-postcard";
import { isQuietPostcard, balancedPostcardNotes } from "./quiet-postcards";
import { reviewSeasonLabels, representativePostcardSeason } from "./review-seasons";

const pilots = publicFeaturedDestinations.filter(([name]) => isQuietPostcard(name));

export function QuietPostcardReview({ homepage = "/" }: { homepage?: string } = {}) {
  const [selected, setSelected] = useState(0);
  const [period, setPeriod] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [replay, setReplay] = useState(0);
  const [lean, setLean] = useState(false);
  const [overview, setOverview] = useState(false);
  const [name, country, lat, lng] = pilots[selected];
  const { date, season } = representativePostcardSeason(name, country, lat, lng, period);
  const place = { name, country, lat, lng, season, localDate: date.toISOString(), compact: false };
  const query = new URLSearchParams({ globeCity: name, globeCountry: country, globeLat: String(lat), globeLng: String(lng), postcardReview: "balanced" });

  return <section className="mx-auto max-w-6xl px-4 py-8" aria-labelledby="quiet-title">
    <h1 id="quiet-title" className="v6-display">NoticeGlobe postcard review</h1>
    <div className="my-4 flex flex-wrap items-end gap-3">
      <label className="grid gap-1">Destination <select className="field" value={selected} onChange={event => setSelected(Number(event.target.value))}>
        {pilots.map(([destination], index) => <option value={index} key={destination}>{destination}</option>)}
      </select></label>
      <label className="grid gap-1">Local season <select className="field" value={period} onChange={event => setPeriod(Number(event.target.value))}>
        {reviewSeasonLabels.map((label, index) => <option value={index} key={label}>{label}</option>)}
      </select></label>
      <button className="btn btn-secondary" aria-pressed={lean} onClick={() => setLean(!lean)}>Mobile artwork width</button>
      <button className="btn btn-secondary" onClick={() => setPlaying(!playing)}>{playing ? "Pause animation" : "Play animation"}</button>
      <button className="btn btn-secondary" onClick={() => { setReplay(replay + 1); setPlaying(true); }}>Replay</button>
    </div>
    {isQuietPostcard(name) && <p className="my-3">{balancedPostcardNotes[name]}</p>}
    <div className="my-4 flex flex-wrap gap-4">
      <a className="v6-link" href={`${homepage}?${query}&postcardLighting=day#noticeglobe-heading`}>Homepage · day</a>
      <a className="v6-link" href={`${homepage}?${query}&postcardLighting=night#noticeglobe-heading`}>Homepage · night</a>
    </div>
    {(["day", "night"] as const).map(light => <section key={light} className="my-6" aria-label={light === "day" ? "Daytime" : "Nighttime"}>
      <h2 className="v6-h2">{light === "day" ? "Daytime" : "Nighttime"}</h2>
      <div className="grid gap-3 lg:grid-cols-3" style={lean ? { maxWidth: 350, gridTemplateColumns: "1fr" } : undefined}>
        {([["Original", false], ["Minimal", true], ["Rebalanced", "balanced"]] as const).map(([label, version]) => <figure key={label}>
          <figcaption className="mb-1">{label}</figcaption>
          <CityPostcard key={replay} {...place} paused={!playing} lighting={light} quietArtwork={version} />
        </figure>)}
      </div>
    </section>)}
    <button className="btn btn-secondary" aria-expanded={overview} onClick={() => setOverview(!overview)}>
      {overview ? "Hide all 35 destinations" : "Review all 35 destinations"}
    </button>
    {overview && <section className="mt-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-5" aria-label="All featured destinations">
      {publicFeaturedDestinations.map(([city, code, latitude, longitude]) => <figure key={city}>
        <figcaption>{city}</figcaption>
        <CityPostcard name={city} country={code} lat={latitude} lng={longitude} compact={false} lighting="day" paused />
      </figure>)}
    </section>}
  </section>;
}
