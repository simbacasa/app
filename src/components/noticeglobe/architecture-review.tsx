"use client";

import { useState } from "react";
import { publicFeaturedDestinations } from "@/lib/noticeglobe-featured";
import { CityPostcard } from "./city-postcard";
import { residentialArchitecture } from "./residential-architecture";
import sources from "./architecture-references.json";
import { cityArtwork } from "./city-registry";
import { representativePostcardSeason, reviewSeasonLabels } from "./review-seasons";

export function ArchitectureReview({ homepage = "/" }: { homepage?: string } = {}) {
  const [index, setIndex] = useState(0);
  const [night, setNight] = useState(false);
  const [period, setPeriod] = useState(1);
  const [animate, setAnimate] = useState(false);
  const [study, setStudy] = useState(false);
  const [collection, setCollection] = useState(false);
  const [name, country, lat, lng] = publicFeaturedDestinations[index];
  const art = cityArtwork(name, country, lat, lng).art;
  const { date, season } = representativePostcardSeason(name, country, lat, lng, period);
  const scene = { name, country, lat, lng, season, localDate: date.toISOString(), compact:false, lighting:night?"night" as const:"day" as const };
  const query = new URLSearchParams({ globeCity:name, globeCountry:country, globeLat:String(lat), globeLng:String(lng), postcardReview:"architecture", postcardLighting:night?"night":"day" });
  const seasonalPostcard = ([city,code,latitude,longitude]: typeof publicFeaturedDestinations[number]) => {
    const local = representativePostcardSeason(city,code,latitude,longitude,period);
    return <CityPostcard name={city} country={code} lat={latitude} lng={longitude} paused compact={false} quietArtwork="architecture"
      architectureStudy={study} lighting={scene.lighting} localDate={local.date.toISOString()} season={local.season} />;
  };
  return <section className="mx-auto max-w-6xl px-4 py-8">
    <h1 className="v6-display">NoticeGlobe residential architecture</h1>
    <div className="my-4 flex flex-wrap items-end gap-3">
      <label className="grid gap-1">{study ? "Postcard" : "Destination"} <select className="field" value={index} onChange={event=>setIndex(Number(event.target.value))}>
        {publicFeaturedDestinations.map(([city], i)=><option value={i} key={city}>{study ? i+1 : city}</option>)}</select></label>
      <label className="grid gap-1">Local season <select className="field" value={period} onChange={event=>setPeriod(Number(event.target.value))}>{reviewSeasonLabels.map((label,i)=><option key={label} value={i}>{label}</option>)}</select></label>
      <button className="btn btn-secondary" aria-pressed={night} onClick={()=>setNight(!night)}>{night ? "Night" : "Day"}</button>
      <button className="btn btn-secondary" onClick={()=>setAnimate(!animate)} disabled={study}>{animate?"Pause":"Play animation"}</button>
      <button className="btn btn-secondary" aria-pressed={study} onClick={()=>setStudy(!study)}>{study?"Show full scene":"Architecture only · hide names"}</button>
    </div>
    {!study && <p className="my-3">{residentialArchitecture[art]?.[0]} <a className="v6-link" href={sources[name]} target="_blank" rel="noreferrer">Photographic reference</a></p>}
    {!study && <a className="v6-link my-3 inline-block" href={`${homepage}?${query}#noticeglobe-heading`}>Homepage preview</a>}
    <div className="grid gap-3 sm:grid-cols-2">
      {!study && <figure><figcaption>Previous artwork</figcaption><CityPostcard {...scene} quietArtwork={["Berlin","Rome","Amsterdam","Kyoto","Cape Town"].includes(name)?"balanced":false} paused={!animate} /></figure>}
      <figure><figcaption>{study?"Residential study":"Architectural refinement"}</figcaption><CityPostcard {...scene} architectureStudy={study} quietArtwork="architecture" paused={!animate} /></figure>
    </div>
    <button className="btn btn-secondary my-4" aria-expanded={collection} onClick={()=>setCollection(!collection)}>{collection?"Hide collection":"Show all 35 destinations"}</button>
    {collection && <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5" aria-label="All 35 destinations">{publicFeaturedDestinations.map((place,i)=>
      <figure key={place[0]}><figcaption>{study?`Postcard ${i+1}`:place[0]}</figcaption>{seasonalPostcard(place)}</figure>)}</div>}
  </section>;
}
