"use client";

import { useState } from "react";
import { featuredDestinations, publicFeaturedDestinations } from "@/lib/noticeglobe-featured";
import { GlobeCanvas, NoticeGlobe } from "./noticeglobe";
import { reviewDestinations } from "./city-registry";
import { PostcardCatalogueReview } from "./postcard-catalogue-review";
import { BenchmarkReview } from "./benchmark-review";
import { CityPostcard } from "./city-postcard";
import { ShootingStar, ShootingStarSprite } from "./shooting-star";
import styles from "./noticeglobe.module.css";
import type { PlaceSuggestion } from "@/lib/geo";
import type { PostcardLight, PostcardSeason } from "./postcard-world";

const places = reviewDestinations.map(place => ({ ...place, label: place.name, bbox: { west: place.lng - .15, south: place.lat - .15, east: place.lng + .15, north: place.lat + .15 } }));
const lights = ["morning", "day", "evening", "night"] as const;
const seasons = ["spring", "summer", "autumn", "winter", "lush", "dry"] as const;
const levels = [
  ["visitor", "Public visitor"],
  ["invited", "Invited visitor"],
  ["applicant", "Application pending"],
  ["verification", "Approved · identity verification needed"],
  ["member", "Activated member"],
] as const;
type ReviewLevel = typeof levels[number][0];

const sample = {
  home: [<article key="home"><h4>A sunny flat near the park</h4><p>12–26 September · €700 / month</p><span>Sample home preview</span></article>],
  search: [<article key="search"><h4>Room or entire home</h4><p>September · 1 person · up to €900</p><span>Sample search preview</span></article>],
};

const orbitView = { lat: 18, lng: 0 };
const daySun = { lat: 18, lng: 0 };
const nightSun = { lat: -18, lng: 180 };
const ignoreOrbitFailure = () => undefined;

export function LivingNoticeGlobeReview() {
  const berlin = places.findIndex(place => place.name === "Berlin");
  const [start, setStart] = useState({ index: berlin, revision: 0 });
  const [destination, setDestination] = useState<PlaceSuggestion | null>(places[berlin]);
  const selected = places.findIndex(place => place.name === destination?.name && place.country === destination.country);
  const [level, setLevel] = useState<ReviewLevel>("visitor");
  const [season, setSeason] = useState<PostcardSeason>();
  const [light, setLight] = useState<PostcardLight>();
  const [posts, setPosts] = useState("both");
  const [de, setDe] = useState(false);
  const homes = posts === "both" || posts === "home";
  const searches = posts === "both" || posts === "search";
  const [playing, setPlaying] = useState(true);
  const restricted = level !== "member";
  const counts = level === "applicant" || level === "verification"
    ? { homes: homes ? 4 : 0, searches: searches ? 2 : 0 }
    : undefined;
  const actions = {
    visitor: null,
    invited: { message: de ? "Jede Begegnung fängt irgendwo an." : "Every connection starts somewhere.", label: de ? "Teil der Community werden" : "Join the community", href: "#controls" },
    applicant: { message: de ? "Du bist einem neuen Zuhause einen Schritt näher." : "You're one step closer to home.", label: de ? "Antragsstatus ansehen" : "View Application Status", href: "#controls" },
    verification: { message: de ? "Dein Antrag wurde angenommen. Bestätige jetzt deine Identität." : "Your application is approved. Confirm your identity to continue.", label: de ? "Identität bestätigen" : "Verify my identity", href: "#controls" },
    member: null,
  };
  const activity = restricted ? { counts, application: actions[level] } : undefined;

  return <section className="mx-auto max-w-7xl px-4 py-6" aria-labelledby="living-review-title">
    <h1 id="living-review-title" className="text-3xl">The Living NoticeGlobe</h1>
    <p>Design review · Synthetic activity and listings</p>
    <div id="controls" className="my-4 flex flex-wrap items-end gap-3">
      <label>Destination <select className="btn btn-secondary" value={selected} onChange={event => {
        const index = Number(event.target.value);
        if (index < 0) return;
        setDestination(places[index]);
        setStart(start => ({ index, revision: start.revision + 1 }));
      }}>
        <option value={-1} disabled>{selected < 0 && destination ? destination.name : "Choose a destination"}</option>
        {places.map((place, index) => <option key={place.name} value={index}>{place.name}</option>)}
      </select></label>
      <label>Discovery level <select className="btn btn-secondary" value={level} onChange={event => {
        const next = levels.find(([value]) => value === event.target.value);
        if (next) setLevel(next[0]);
      }}>
        {levels.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <label>Season <select className="btn btn-secondary" value={season ?? ""} onChange={event => setSeason(seasons.find(value => value === event.target.value))}>
        <option value="">Local date</option>{seasons.map(value => <option key={value}>{value}</option>)}
      </select></label>
      <label>Lighting <select className="btn btn-secondary" value={light ?? ""} onChange={event => setLight(lights.find(value => value === event.target.value))}>
        <option value="">Local sun</option>{lights.map(value => <option key={value}>{value}</option>)}
      </select></label>
      <label>Sample activity <select className="btn btn-secondary" value={posts} onChange={event => setPosts(event.target.value)}>
        <option value="both">Homes and searches</option><option value="home">Homes only</option>
        <option value="search">Searches only</option><option value="empty">No postings</option>
      </select></label>
      <button className="btn btn-secondary" onClick={() => setDe(!de)}>{de ? "English" : "Deutsch"}</button>
      <button className="btn btn-secondary" onClick={() => setPlaying(!playing)}>{playing ? "Pause scenery" : "Play scenery"}</button>
    </div>
    <div className="mx-auto">
      <NoticeGlobe key={start.revision} de={de} onDestinationChange={setDestination} live={{
        cities: places.map((place, index) => ({ ...place, featured: (restricted ? publicFeaturedDestinations : featuredDestinations).some(([name]) => name === place.name), homes: index === selected && homes, searches: index === selected && searches })), selected: start.index, loaded: destination, unavailable: false, restricted, activity,
        cards: restricted ? null : { home: homes ? sample.home : [], search: searches ? sample.search : [] },
        postcardLighting: light, postcardSeason: season, reviewOnly: true, sceneryPaused: !playing,
      }} />
    </div>
    <BenchmarkReview />
    <PostcardCatalogueReview />
    <section className="my-12 grid gap-4" aria-labelledby="lion-scale-title">
      <h2 id="lion-scale-title" className="text-2xl">Walking lion scale</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {([false, true] as const).map(smallerLion => <div key={String(smallerLion)}>
          <h3>{smallerLion ? "13% smaller" : "Current size"}</h3>
          <CityPostcard {...(destination ?? places[berlin])} compact={false} paused={!playing} lighting={light} season={season} smallerLion={smallerLion} />
        </div>)}
      </div>
    </section>
    <section className="my-12 grid gap-4" aria-labelledby="shooting-star-title">
      <h2 id="shooting-star-title" className="text-2xl">The little travelling star</h2>
      <div className="flex items-center gap-8"><ShootingStarSprite size={11} /><ShootingStarSprite size={88} /></div>
      <div className="grid gap-6 sm:grid-cols-2">
        {([{ label: "Day", sun: daySun }, { label: "Night", sun: nightSun }]).map(({ label, sun }) => <div key={label}>
          <h3>{label}</h3>
          <div className={styles.stage}>
            <GlobeCanvas view={orbitView} sun={sun} night="refined" onFailure={ignoreOrbitFailure} />
            <ShootingStar view={orbitView} running={playing} />
          </div>
        </div>)}
      </div>
    </section>
  </section>;
}
