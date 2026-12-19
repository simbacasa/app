"use client";

import { useState } from "react";
import { CityPostcard } from "./city-postcard";
import { reviewDestinations } from "./city-registry";
import type { PostcardLight, PostcardSeason } from "./postcard-world";

const notes = {
  Berlin: "Altbau bays and a lit Späti sit beside the elevated U-Bahn. Street trees and a bicycle anchor the scene at pavement level.",
  Lisbon: "Azulejos, balconies and an espresso terrace line the slope. A red bridge appears beyond the tram tracks.",
  Kyoto: "Seasonal canopies frame the machiya, tea-house windows and lanterns. Compare spring blossoms with autumn maple and winter branches.",
  "Cape Town": "Bo-Kaap stoops and low fynbos border the coastal path beneath Table Mountain. Compare the dry summer with the cooler winter.",
  "New York": "Stoops and a lit bagel-shop counter give the skyline a neighbourhood foreground. Watch for the yellow taxi below the apartment windows.",
};
const scenes = Object.keys(notes).map(name => reviewDestinations.find(place => place.name === name)!);
const seasons: PostcardSeason[] = ["spring", "summer", "autumn", "winter"];

export function BenchmarkReview() {
  const [reveal, setReveal] = useState(false);
  const [play, setPlay] = useState(true);
  const [small, setSmall] = useState(false);
  const [width, setWidth] = useState("homepage");
  const [season, setSeason] = useState<PostcardSeason>("spring");
  const [light, setLight] = useState<PostcardLight>("day");
  return <section className="mx-auto max-w-6xl px-4 py-8" aria-labelledby="benchmark-title">
    <h2 id="benchmark-title" className="v6-display">Five NoticeGlobe reference postcards</h2>
    <div className="my-4 flex flex-wrap gap-3">
      <label>Season <select value={season} onChange={event => setSeason(event.target.value as PostcardSeason)}>
        {seasons.map(value => <option key={value}>{value}</option>)}
      </select></label>
      <label>Light <select value={light} onChange={event => setLight(event.target.value as PostcardLight)}>
        {["day","morning","evening","night"].map(value => <option key={value}>{value}</option>)}
      </select></label>
      <label>Display <select value={width} onChange={event => setWidth(event.target.value)}>
        <option value="homepage">Homepage</option><option value="native">Native 270 × 90</option><option value="mobile">Mobile</option>
      </select></label>
      <button type="button" className="btn btn-secondary" aria-pressed={reveal} onClick={() => setReveal(!reveal)}>Reveal destinations</button>
      <button type="button" className="btn btn-secondary" aria-pressed={small} onClick={() => setSmall(!small)}>Smaller lion</button>
      <button type="button" className="btn btn-secondary" onClick={() => setPlay(!play)}>{play ? "Pause" : "Play"}</button>
    </div>
    {scenes.map((place, index) => <article key={place.name} className="my-6 border border-petrol p-3">
      <h3 className="v6-h2">{reveal ? place.name : `Postcard ${index + 1}`}</h3>
      {reveal && <p>{notes[place.name as keyof typeof notes]}</p>}
      <div className="grid gap-3 md:grid-cols-2" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))", gap: ".75rem" }}>
        {[true, false].map(previous => <figure key={String(previous)} style={{ margin: 0, width: "100%", maxWidth: width === "native" ? 270 : width === "mobile" ? 340 : 570 }}>
          <figcaption>{previous ? "Previous" : "Refined"}</figcaption>
          <CityPostcard {...place} compact={false} paused={!play} season={season} lighting={light} previousArtwork={previous} smallerLion={small} />
        </figure>)}
      </div>
    </article>)}
  </section>;
}
