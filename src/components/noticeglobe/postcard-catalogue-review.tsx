"use client";

import { useState } from "react";
import { publicFeaturedDestinations } from "@/lib/noticeglobe-featured";
import { CityPostcard } from "./city-postcard";
import type { PostcardLight } from "./postcard-world";
import { representativePostcardSeason, reviewSeasonLabels } from "./review-seasons";

// A fixed, interleaved order keeps review notes reproducible.
const cards = publicFeaturedDestinations.map((_, index) =>
  publicFeaturedDestinations[(index * 13 + 5) % publicFeaturedDestinations.length]);
const countries = new Intl.DisplayNames(["en"], { type: "region" });

export function PostcardCatalogueReview() {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [period, setPeriod] = useState(0);
  const [light, setLight] = useState<PostcardLight>("day");
  const [compare, setCompare] = useState(false);
  const [name, country, lat, lng] = cards[index];
  const { date, season } = representativePostcardSeason(name, country, lat, lng, period);
  const next = (step: number) => {
    setIndex(value => (value + step + cards.length) % cards.length);
    setRevealed(false);
  };
  const scene = { name, country, lat, lng, compact: false, paused: !playing, lighting: light, season, localDate: date.toISOString() };

  return <section className="my-12 grid gap-4" aria-labelledby="catalogue-review">
    <h2 id="catalogue-review" className="text-2xl">Blind artwork review</h2>
    <div className="flex flex-wrap items-end gap-3">
      <button className="btn btn-secondary" aria-label="Previous postcard" onClick={() => next(-1)}>‹</button>
      <label>Postcard <select className="btn btn-secondary" value={index} onChange={event => {
        setIndex(Number(event.target.value)); setRevealed(false);
      }}>{cards.map((entry, position) => <option value={position} key={entry[0]}>{position + 1} of {cards.length}</option>)}</select></label>
      <button className="btn btn-secondary" aria-label="Next postcard" onClick={() => next(1)}>›</button>
      <button className="btn btn-secondary" aria-pressed={revealed} onClick={() => setRevealed(!revealed)}>{revealed ? "Hide destination" : "Reveal destination"}</button>
      <label>Season <select className="btn btn-secondary" value={period} onChange={event => setPeriod(Number(event.target.value))}>
        {reviewSeasonLabels.map((label, position) => <option key={label} value={position}>{label}</option>)}
      </select></label>
      <label>Lighting <select className="btn btn-secondary" value={light} onChange={event => {
        const picked = (["morning", "day", "evening", "night"] as const).find(option => option === event.target.value);
        if (picked) setLight(picked);
      }}><option value="morning">Morning</option><option value="day">Day</option><option value="evening">Evening</option><option value="night">Night</option></select></label>
      <button className="btn btn-secondary" onClick={() => setPlaying(!playing)}>{playing ? "Pause animation" : "Play animation"}</button>
      <button className="btn btn-secondary" aria-pressed={compare} onClick={() => setCompare(!compare)}>Compare lion sizes</button>
    </div>
    <p aria-live="polite">{revealed ? `${name}, ${countries.of(country)}` : "Destination hidden"}</p>
    <div className={compare ? "grid max-w-5xl gap-5 sm:grid-cols-2" : "max-w-3xl"}>
      <div>{compare && <h3>Approved size</h3>}<CityPostcard {...scene} /></div>
      {compare && <div><h3>Approximately 13% smaller</h3><CityPostcard {...scene} smallerLion /></div>}
    </div>
  </section>;
}
