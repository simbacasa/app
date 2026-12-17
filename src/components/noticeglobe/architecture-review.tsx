"use client";

import { useState } from "react";
import { publicFeaturedDestinations } from "@/lib/noticeglobe-featured";
import { CityPostcard } from "./city-postcard";
import { hasWinterFinishing } from "./postcard-seasonal-atmosphere";
import { residentialArchitecture } from "./residential-architecture";
import sources from "./architecture-references.json";
import { cityArtwork } from "./city-registry";
import { postcardSeasonLabel, representativePostcardSeason, reviewSeasonLabels } from "./review-seasons";

export function ArchitectureReview({ homepage = "/", initialCollection = false, initialStudy = false, initialBlindSeasons = false, initialWinter = false }: { homepage?: string; initialCollection?: boolean; initialStudy?: boolean; initialBlindSeasons?: boolean; initialWinter?: boolean } = {}) {
  const [index, setIndex] = useState(0);
  const [light, setLight] = useState<"day" | "morning" | "evening" | "night">("day");
  const [period, setPeriod] = useState(initialWinter ? 4 : 1);
  const [animate, setAnimate] = useState(false);
  const [study, setStudy] = useState(initialStudy);
  const [compareSeasons, setCompareSeasons] = useState(initialBlindSeasons);
  const [blind, setBlind] = useState(initialBlindSeasons);
  const [collection, setCollection] = useState(initialCollection);
  const [winterReview, setWinterReview] = useState(initialWinter);
  const [name, country, lat, lng] = publicFeaturedDestinations[index];
  const art = cityArtwork(name, country, lat, lng).art;
  const { date, season } = representativePostcardSeason(name, country, lat, lng, period);
  const scene = { name, country, lat, lng, season, localDate: date.toISOString(), compact:false, lighting: light };
  const periods = [1, 2, 3, 4].map(period => representativePostcardSeason(name, country, lat, lng, period));
  const distinctSeasons = periods.filter((entry, i) => periods.findIndex(candidate => candidate.season === entry.season) === i);
  const comparison = blind ? [...distinctSeasons.slice(1).reverse(), distinctSeasons[0]] : distinctSeasons;
  const query = new URLSearchParams({ globeCity:name, globeCountry:country, globeLat:String(lat), globeLng:String(lng), postcardReview:"architecture", postcardLighting:light });
  const seasonalPostcard = ([city,code,latitude,longitude]: typeof publicFeaturedDestinations[number]) => {
    const local = representativePostcardSeason(city,code,latitude,longitude,period);
    return <CityPostcard name={city} country={code} lat={latitude} lng={longitude} paused compact={false} quietArtwork="architecture"
      architectureStudy={study} lighting={scene.lighting} localDate={local.date.toISOString()} season={local.season} />;
  };
  return <section className="mx-auto max-w-6xl px-4 py-8">
    <h1 className="v6-display">NoticeGlobe seasonal atmosphere</h1>
    <div className="my-4 flex flex-wrap items-end gap-3">
      <label className="grid gap-1">{study ? "Postcard" : "Destination"} <select className="field" value={index} onChange={event=>setIndex(Number(event.target.value))}>
        {publicFeaturedDestinations.map(([city], i)=><option value={i} key={city}>{study ? i+1 : city}</option>)}</select></label>
      <label className="grid gap-1">Local season <select className="field" value={period} onChange={event=>setPeriod(Number(event.target.value))}><option value={0}>{reviewSeasonLabels[0]}</option>
        {(blind ? comparison : periods).map((local, i) => <option key={local.month} value={periods.indexOf(local) + 1}>
          {blind ? `Sample ${i + 1}` : `${postcardSeasonLabel(name, local.season)} · ${new Intl.DateTimeFormat("en", {month:"long", timeZone:"UTC"}).format(local.date)}`}
        </option>)}</select></label>
      <label className="grid gap-1">Lighting <select className="field" value={light} onChange={event=>setLight(event.target.value as typeof light)}>
        <option value="day">Day</option><option value="morning">Dawn</option><option value="evening">Dusk</option><option value="night">Night</option>
      </select></label>
      <button className="btn btn-secondary" onClick={()=>setAnimate(!animate)} disabled={study}>{animate?"Pause":"Play animation"}</button>
      <button className="btn btn-secondary" aria-pressed={study} onClick={()=>setStudy(!study)}>{study?"Show full scene":"Architecture only · hide names"}</button>
    </div>
    {!study && <p className="my-3">{residentialArchitecture[art]?.[0]} <a className="v6-link" href={sources[name]} target="_blank" rel="noreferrer">Photographic reference</a></p>}
    {!study && <a className="v6-link my-3 inline-block" href={`${homepage}?${query}#noticeglobe-heading`}>Homepage preview</a>}
    <div className="grid gap-3 sm:grid-cols-2">
      {!study && <figure><figcaption>Previous artwork</figcaption><CityPostcard {...scene} quietArtwork="architecture" previousFinishing paused={!animate} /></figure>}
      <figure><figcaption>{study?"Residential study":"Finishing adjustments"}</figcaption><CityPostcard {...scene} architectureStudy={study} quietArtwork="architecture" paused={!animate} /></figure>
    </div>
    {!study && <button className="btn btn-secondary my-4 mr-3" aria-expanded={compareSeasons} onClick={()=>setCompareSeasons(!compareSeasons)}>{compareSeasons?"Hide seasonal comparisons":"Compare local seasons"}</button>}
    {!study && compareSeasons && <button className="btn btn-secondary my-4 mr-3" aria-pressed={blind} onClick={()=>setBlind(!blind)}>{blind?"Reveal season labels":"Hide season labels"}</button>}
    {!study && compareSeasons && <div className="grid gap-4 sm:grid-cols-2" aria-label="Local seasons, day and night">
      {comparison.map((local, i) => <figure key={local.season}>
        <figcaption>{blind ? `Sample ${i + 1}` : `${postcardSeasonLabel(name, local.season)} · ${new Intl.DateTimeFormat("en", {month:"long", timeZone:"UTC"}).format(local.date)}`}</figcaption>
        <div className="grid gap-1">
          <CityPostcard {...scene} localDate={local.date.toISOString()} season={local.season} lighting="day" quietArtwork="architecture" paused />
          <CityPostcard {...scene} localDate={local.date.toISOString()} season={local.season} lighting="night" quietArtwork="architecture" paused />
        </div>
      </figure>)}
    </div>}
    {!study && <button className="btn btn-secondary my-4 mr-3" aria-expanded={winterReview} onClick={()=>setWinterReview(!winterReview)}>{winterReview?"Hide winter examples":"Review winter examples"}</button>}
    {!study && winterReview && <div className="grid gap-4" aria-label="Before and after winter examples">
      {publicFeaturedDestinations.filter(([city]) => hasWinterFinishing(city)).map(([city, code, latitude, longitude]) => {
        const winter = representativePostcardSeason(city, code, latitude, longitude, 4);
        const props = { name: city, country: code, lat: latitude, lng: longitude, localDate: winter.date.toISOString(), season: winter.season, compact: false };
        return <article key={city}><h2 className="mb-2 v6-h2">{city}</h2><div className="grid grid-cols-2 gap-3">
          {(["day", "night"] as const).flatMap(lighting => [true, false].map(previous => <figure key={`${lighting}-${previous}`}>
            <figcaption>{lighting === "day" ? "Day" : "Night"} · {previous ? "Before" : "After"}</figcaption>
            <CityPostcard {...props} lighting={lighting} quietArtwork="architecture" previousFinishing={previous} paused />
          </figure>))}
        </div></article>;
      })}
    </div>}
    <button className="btn btn-secondary my-4" aria-expanded={collection} onClick={()=>setCollection(!collection)}>{collection?"Hide collection":"Show all 35 destinations"}</button>
    {collection && <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5" aria-label="All 35 destinations">{publicFeaturedDestinations.map((place,i)=>
      <figure key={place[0]}><figcaption>{study?`Postcard ${i+1}`:place[0]}</figcaption>{seasonalPostcard(place)}</figure>)}</div>}
  </section>;
}
