"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { GlobeCity, GlobeFilter } from "@/lib/noticeglobe";
import { countryName } from "@/lib/explore-locations";
import { Mascot } from "@/components/brand/mascot";
import { PublishingQuickStart } from "@/components/publishing-quick-start";
import type { PlaceSuggestion } from "@/lib/geo";
import { PlaceInput, placeToParams } from "@/components/place-input";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { cities as fixtureCities, sampleActivity, type Activity } from "./fixtures";
import { drawGlobe, globeSize, project, type View, type GlobePalette } from "./projection";
import { nightLights, subsolarPoint, threadPoints, type GlobeAtmosphere, type GlobeNight } from "./atmosphere";
import { scrollToGlobePreview } from "./preview-scroll";
import { ReviewIcon } from "./review-icons";
import styles from "./noticeglobe.module.css";

const overview: View = { lat: 41, lng: 13.405 };
type CityIdentity = Pick<PlaceSuggestion, "name" | "country"> & Partial<Pick<PlaceSuggestion, "lat" | "lng">>;
const sameCity = (a: CityIdentity | null, b: CityIdentity | null) =>
  Boolean(a && b && a.country === b.country && a.name.toLowerCase() === b.name.toLowerCase()
    && (a.lat === undefined || a.lng === undefined || b.lat === undefined || b.lng === undefined
      || distanceKm({ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng }) <= 40));

function distanceKm(a: Pick<PlaceSuggestion, "lat" | "lng">, b: Pick<PlaceSuggestion, "lat" | "lng">) {
  const lat = (b.lat - a.lat) * Math.PI / 180;
  const lng = (b.lng - a.lng) * Math.PI / 180;
  const h = Math.sin(lat / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(lng / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
type Filter = GlobeFilter;
type Review = { cards: Record<string, ReactNode>; selected: number; markerSize: 24 | 28 | 32; previousMarkers?: boolean; automatic?: boolean; inHomepage?: boolean; state?: string; palette?: GlobePalette; atmosphere?: GlobeAtmosphere; utc?: number; view?: View; night?: GlobeNight; still?: boolean };
type LiveCity = Omit<GlobeCity, "homes" | "searches" | "latestHomeAt" | "latestSearchAt"> & { homes: boolean; searches: boolean };
type LiveGlobe = { cities: LiveCity[]; destination?: PlaceSuggestion; selected: number | null; loaded: CityIdentity | null; cards: Record<"home" | "search", ReactNode[]> | null; automatic?: boolean; initialTab?: "home" | "search"; unavailable: boolean; restricted?: boolean };

function GlobeCanvas({ view, palette, sun, night, onFailure }: { view: View; palette?: GlobePalette; sun?: View; night: GlobeNight; onFailure: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [mask, setMask] = useState<Uint8ClampedArray>();
  const frame = useRef<ImageData>(null);
  useEffect(() => {
    const image = new Image();
    image.onload = () => {
      const buffer = document.createElement("canvas");
      buffer.width = image.width;
      buffer.height = image.height;
      const ctx = buffer.getContext("2d");
      if (!ctx) { onFailure(); return; }
      ctx.drawImage(image, 0, 0);
      setMask(ctx.getImageData(0, 0, image.width, image.height).data);
    };
    image.onerror = onFailure;
    image.src = "/brand-lab/noticeglobe/land.png";
    return () => { image.onload = null; image.onerror = null; };
  }, [onFailure]);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !mask) return;
    frame.current ??= ctx.createImageData(globeSize, globeSize);
    drawGlobe(ctx, mask, view, frame.current, palette, sun, night);
  }, [mask, view, palette, sun, night]);
  return <canvas aria-hidden="true" ref={canvas} width={globeSize} height={globeSize} />;
}

function NightLights({ view, sun, shimmering, baseline }: { view: View; sun: View; shimmering: boolean; baseline: boolean }) {
  return <div className={styles.nightLights} aria-hidden="true" data-shimmering={shimmering} data-baseline={baseline}>
    {nightLights(view, sun, baseline ? .64 : .86).map(point => <span key={point.index} style={{
      left: `${point.x * 100}%`, top: `${point.y * 100}%`, opacity: point.opacity,
      "--shimmer-time": `${5 + point.index % 5}s`, "--shimmer-delay": `-${point.index * .71}s`,
    } as CSSProperties} data-gold={point.index % 3 === 0} />)}
  </div>;
}

function GoldenThread({ view, running }: { view: View; running: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);
  const camera = useRef(view);
  useEffect(() => { camera.current = view; }, [view]);
  useEffect(() => {
    const element = canvas.current;
    const ctx = element?.getContext("2d");
    if (!element || !ctx) return;
    ctx.clearRect(0, 0, globeSize, globeSize);
    if (!running) return;
    ctx.strokeStyle = ctx.fillStyle = getComputedStyle(element).color;
    let last = performance.now();
    function draw() {
      if (!ctx) return;
      const now = performance.now();
      const delta = now - last;
      last = now;
      if (document.hidden) return;
      elapsed.current += Math.min(delta, 150);
      ctx.clearRect(0, 0, globeSize, globeSize);
      const points = threadPoints(elapsed.current, camera.current);
      for (let i = 1; i < points.length; i++) {
        const from = points[i - 1], to = points[i];
        if (from.z <= .015 || to.z <= .015 || !to.alpha) continue;
        ctx.globalAlpha = to.alpha * .78;
        ctx.beginPath();
        ctx.moveTo(Math.round(from.x * globeSize) + .5, Math.round(from.y * globeSize) + .5);
        ctx.lineTo(Math.round(to.x * globeSize) + .5, Math.round(to.y * globeSize) + .5);
        ctx.stroke();
      }
      const head = points.at(-1);
      if (head && head.z > .015 && head.alpha > 0) {
        ctx.globalAlpha = head.alpha;
        ctx.fillRect(Math.round(head.x * globeSize) - 1, Math.round(head.y * globeSize) - 1, 2, 2);
      }
    }
    const timer = window.setInterval(draw, 70);
    return () => window.clearInterval(timer);
  }, [running]);
  return <canvas aria-hidden="true" ref={canvas} className={styles.thread} width={globeSize} height={globeSize} />;
}

function ActivityCard({ item, de, onOpen, detailed = false }: { item: Activity; de: boolean; onOpen?: () => void; detailed?: boolean }) {
  return <article className={styles.card}>
    <div className={`${styles.photo} ${item.image.includes("/avatars/") ? styles.lion : ""}`}><img src={item.image} alt="" draggable={false} /></div>
    <h3 data-search={item.kind === "search"}>{item.title}</h3>
    <p>{fixtureCities[item.city].name}</p>
    <p>{item.dates}</p>
    <strong>{item.kind === "search" ? (de ? "Bis " : "Up to ") : ""}{item.price}</strong>
    {detailed && <Link className="v6-link inline-flex min-h-11 items-center font-retro" href={`/brand-lab/noticeglobe/listing/${item.id}`}>
      {de ? "Beispielbeitrag öffnen ›" : "Open sample listing ›"}
    </Link>}
    {onOpen && <button className="v6-link min-h-11 font-retro" onClick={onOpen}>{item.kind === "home" ? (de ? "Zuhause ansehen ›" : "View home ›") : (de ? "Suche ansehen ›" : "View search ›")}</button>}
  </article>;
}

export function NoticeGlobe({ de, initialSide = false, initialBerlin = false, artwork = false, live, review }: {
  de: boolean; initialSide?: boolean; initialBerlin?: boolean; artwork?: boolean; live?: LiveGlobe; review?: Review;
}) {
  const router = useRouter();
  const cities = live?.cities ?? fixtureCities;
  const discovery = Boolean(live || review);
  const initialIndex = live?.selected ?? (review && review.selected >= 0 ? review.selected : null);
  const pixelPins = !review?.previousMarkers;
  const pinSize = review?.markerSize ?? 28;
  const initialCity = (initialIndex === null ? null : cities[initialIndex]) ?? live?.destination ?? null;
  const atmosphere = review?.atmosphere ?? (live ? "thread" : "original");
  const night = review?.night ?? "refined";
  const [utc, setUtc] = useState(review?.utc);
  const sun = useMemo(() => atmosphere !== "original" && utc !== undefined ? subsolarPoint(utc) : undefined, [atmosphere, utc]);
  const automatic = live?.automatic ?? review?.automatic ?? false;
  const [view, setView] = useState<View>(review?.view ?? (initialCity && !automatic ? { lat: initialCity.lat, lng: initialCity.lng } : overview));
  const [side, setSide] = useState(initialSide);
  const [berlin, setBerlin] = useState(initialBerlin);
  const [place, setPlace] = useState<PlaceSuggestion | null>(initialCity ?? null);
  const cityIndex = cities.findIndex(location => sameCity(location, place));
  const city = cityIndex >= 0 ? cityIndex : null;
  const [initialPreview, setInitialPreview] = useState(automatic);
  const selectedCity = initialPreview ? null : city;
  const [filter, setFilter] = useState<Filter>("all");
  const [paused, setPaused] = useState(Boolean(review?.still));
  const [destinationPaused, setDestinationPaused] = useState(Boolean(initialCity && !automatic));
  const [tab, setTab] = useState<"home" | "search" | null>(live?.initialTab ?? null);
  const [slide, setSlide] = useState(0);
  const [globeFailed, setGlobeFailed] = useState(review?.state === "unavailable");
  const handleGlobeFailure = useCallback(() => setGlobeFailed(true), []);
  const [reduced, setReduced] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [cluster, setCluster] = useState<number[]>();
  const [inView, setInView] = useState(false);
  const [stageWidth, setStageWidth] = useState(455);
  const [markerInfo, setMarkerInfo] = useState<string | null>(null);
  const [detail, setDetail] = useState<Activity>();
  const [stageFocused, setStageFocused] = useState(false);
  const [showDirectory, setShowDirectory] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLElement>(null);
  const preview = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const turn = useRef(0);
  const [pinScroll, setPinScroll] = useState<{ city: PlaceSuggestion | null } | null>(null);
  const pointers = useRef(new Map<number, {x: number; y: number}>());
  const labels = { all: de ? "Alle" : "All", home: de ? "Zuhause" : "Homes", search: de ? "Suchende" : "People looking" };

  const latestLabels = { home: de ? "Neueste Angebote" : "Latest homes", search: de ? "Neueste Gesuche" : "Latest searches" };

  const activity = useMemo(() => (live || review?.state === "empty" || review?.state === "unavailable" ? [] : sampleActivity).filter(item => {
    // Local fixtures exercise both single-category empty states.
    if (review && ((fixtureCities[item.city].name === "Melbourne" && item.kind === "search")
      || (fixtureCities[item.city].name === "Tokyo" && item.kind === "home"))) return false;
    return !berlin || item.city === 0 || (item.city === 1 && item.rank < 10);
  }), [live, review, berlin]);
  const filtered = activity.filter(item => filter === "all" || filter === item.kind);
  const recent = activity.filter(item => city === null || item.city === city);
  const shown = cluster ? filtered.filter(item => cluster.includes(item.city)) : [];

  function updateListings(destination: PlaceSuggestion | null) {
    if (!live) return;
    const params = new URLSearchParams();
    if (de) params.set("lang", "de");
    if (destination) {
      params.set("globeCity", destination.name);
      params.set("globeCountry", destination.country);
      params.set("globeLat", destination.lat.toFixed(5));
      params.set("globeLng", destination.lng.toFixed(5));
    }
    router.replace(params.size ? `/?${params}` : "/", { scroll: false });
  }
  function chooseCity(index: number | null) {
    travelTo(index === null ? null : cities[index] ?? null);
  }

  function travelTo(destination: PlaceSuggestion | null) {
    setPinScroll(null);
    if (!initialPreview || destination !== null) updateListings(destination);
    setTab(null);
    setSlide(0);
    setPlace(destination);
    setInitialPreview(false);
    setDestinationPaused(Boolean(destination));
    setMarkerInfo(null);
    setShowDirectory(false);
    setCluster(undefined);
    setDetail(undefined);
    rail.current?.scrollTo({ left: 0 });
    cancelAnimationFrame(turn.current);
    turn.current = 0;
    const target = destination ? { lat: destination.lat, lng: destination.lng } : overview;
    if (reduced) { setView(target); return; }
    const start = view;
    const began = performance.now();
    const delta = ((target.lng - start.lng + 540) % 360) - 180;
    function tick(now: number) {
      const progress = Math.min(1, (now - began) / 370);
      const eased = 1 - (1 - progress) ** 3;
      setView({lat: start.lat + (target.lat - start.lat) * eased, lng: start.lng + delta * eased});
      turn.current = progress < 1 ? requestAnimationFrame(tick) : 0;
    }
    turn.current = requestAnimationFrame(tick);
  }
  useEffect(() => () => cancelAnimationFrame(turn.current), []);
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!stage.current) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
    const size = new ResizeObserver(([entry]) => setStageWidth(entry.contentRect.width));
    observer.observe(stage.current);
    size.observe(stage.current);
    return () => { observer.disconnect(); size.disconnect(); };
  }, []);
  useEffect(() => {
    if (!inView || globeFailed || artwork || reduced || paused || destinationPaused || dragging || detail || markerInfo !== null || stageFocused) return;
    const interval = setInterval(() => {
      if (!document.hidden && !turn.current) setView(v => ({...v, lng: (v.lng + .17) % 360}));
    }, 55);
    return () => clearInterval(interval);
  }, [inView, globeFailed, artwork, reduced, paused, destinationPaused, dragging, detail, markerInfo, stageFocused]);

  useEffect(() => {
    if (!inView || globeFailed || atmosphere === "original" || review?.utc !== undefined) return;
    const sync = () => { if (!document.hidden) setUtc(Date.now()); };
    sync();
    const timer = window.setInterval(sync, 30_000);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [inView, globeFailed, atmosphere, review?.utc]);

  function move(dx: number, dy: number) {
    setView(v => ({...v, lng: (v.lng + dx) % 360, lat: clamp(v.lat + dy, -85, 85)}));
  }
  function movePointer(e: PointerEvent<HTMLDivElement>) {
    const previous = pointers.current.get(e.pointerId);
    if (!previous) return;
    if (pointers.current.size === 1) move(-(e.clientX - previous.x) * .47, (e.clientY - previous.y) * .4);
    pointers.current.set(e.pointerId, {x:e.clientX, y:e.clientY});
  }
  function release(e: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId);
    if (!pointers.current.size) setDragging(false);
  }
  const markerGroups: {x:number; y:number; indices:number[]; items:Activity[]; homes:number; searches:number}[] = [];
  for (const [index, place] of cities.entries()) {
    const items = (review ? activity : filtered).filter(item => item.city === index);
    const homes = live ? Number(live.cities[index].homes) : items.filter(item => item.kind === "home").length;
    const searches = live ? Number(live.cities[index].searches) : items.length - homes;
    if (!homes && !searches) continue;
    const dot = project(place.lat, place.lng, view);
    if (dot.z <= .035 || dot.x < .045 || dot.x > .955 || dot.y < .045 || dot.y > .955) continue;
    markerGroups.push({x:dot.x,y:dot.y,indices:[index],items,homes,searches});
  }

  // Match the hit areas rather than a fixed geographical radius. Keep the
  // selected city's marker anchored to its real position.
  const hitWidth = (group: (typeof markerGroups)[number]) =>
    !pixelPins && group.homes && group.searches ? 52 : 44;
  function nearbyCities(a: number, b: number) {
    const first = cities[a], second = cities[b];
    const radians = Math.PI / 180;
    const midpoint = (first.lat + second.lat) * radians / 2;
    const longitude = ((second.lng - first.lng + 540) % 360) - 180;
    return Math.hypot(first.lat - second.lat, longitude * Math.cos(midpoint)) <= 4.5;
  }
  for (let i = 0; i < markerGroups.length; i++) {
    const group = markerGroups[i];
    for (let j = i + 1; j < markerGroups.length; j++) {
      const other = markerGroups[j];
      if (Math.abs(group.x - other.x) * stageWidth >= (hitWidth(group) + hitWidth(other)) / 2 + 4
        || Math.abs(group.y - other.y) * stageWidth >= 48) continue;
      if (discovery && selectedCity !== null && (group.indices.includes(selectedCity) || other.indices.includes(selectedCity))) continue;
      if (discovery && !group.indices.every(a => other.indices.every(b => nearbyCities(a, b)))) continue;
      const anchor = other.indices.includes(selectedCity ?? -1) ? other : group.indices.includes(selectedCity ?? -1) ? group : null;
      const size = group.indices.length + other.indices.length;
      group.x = anchor?.x ?? (group.x * group.indices.length + other.x * other.indices.length) / size;
      group.y = anchor?.y ?? (group.y * group.indices.length + other.y * other.indices.length) / size;
      group.indices.push(...other.indices);
      group.items.push(...other.items);
      group.homes += other.homes;
      group.searches += other.searches;
      markerGroups.splice(j, 1);
      // A merge can move or widen this marker and create a new collision.
      i = -1;
      break;
    }
  }

  if (discovery) {
    const placed: typeof markerGroups = [];
    const margin = 24 / Math.max(stageWidth, 240);
    const step = 12 / Math.max(stageWidth, 240);
    const ordered = [...markerGroups].sort((a,b) =>
      Number(b.indices.includes(selectedCity ?? -1)) - Number(a.indices.includes(selectedCity ?? -1)));
    for (const group of ordered) {
      const overlaps = (x: number, y: number) => placed.some(other =>
        Math.abs(other.x - x) * stageWidth < (hitWidth(group) + hitWidth(other)) / 2
        && Math.abs(other.y - y) * stageWidth < 44);
      if (overlaps(group.x, group.y)) {
        const offsets = [1, -1, 2, -2, 3, -3, 4, -4];
        const positions = offsets.flatMap(offset => [[group.x, group.y + offset * step], [group.x + offset * step, group.y]]);
        const free = positions.find(([x,y]) => x >= margin && x <= 1-margin && y >= margin && y <= 1-margin && !overlaps(x,y));
        if (free) [group.x, group.y] = free;
      }
      placed.push(group);
    }
    markerGroups.splice(0, markerGroups.length, ...placed);
  }

  function show(items: Activity[], indices: number[], origin: HTMLElement) {
    opener.current = origin;
    if (items.length === 1) { setDetail(items[0]); setCluster(undefined); }
    else { setDetail(undefined); setCluster(indices); }
    requestAnimationFrame(() => preview.current?.focus());
  }
  function resetWorldwide() {
    if (review) setFilter("all");
    chooseCity(null);
  }

  function closePreview() { setCluster(undefined); setDetail(undefined); opener.current?.focus(); }

  const explore = new URLSearchParams({tab:filter === "search" ? "people" : "homes"});
  if (city !== null) { explore.set("boardCity",cities[city].name); explore.set("boardCountry",cities[city].country); }
  if (de) explore.set("lang","de");
  const loaded = live && sameCity(live.loaded, place);
  const cards = live ? (loaded ? live.cards : null) : review && review.state !== "unavailable" ? {
    home: recent.filter(item => item.city === city && item.kind === "home").map(item => review.cards[item.id]),
    search: recent.filter(item => item.city === city && item.kind === "search").map(item => review.cards[item.id]),
  } : null;
  const markerCity = city === null ? undefined : live?.cities[city];
  const searchOnly = cards
    ? !cards.home.length && cards.search.length > 0
    : markerCity?.searches && !markerCity.homes;
  const activeTab = tab ?? (searchOnly ? "search" : "home");
  const postcards = cards?.[activeTab] ?? [];
  const cityLink = new URLSearchParams({ tab: activeTab === "home" ? "homes" : "people" });
  if (place) {
    cityLink.set("boardCity", place.name);
    cityLink.set("boardCountry", place.country);
  }
  if (de) cityLink.set("lang", "de");
  const rotationStopped = paused || destinationPaused || reduced || dragging || markerInfo !== null || stageFocused || !inView || globeFailed;
  const panelOpen = discovery && Boolean(place || cluster);
  const cityChoices = (cluster ?? []).slice().sort((a,b) => cities[a].name.localeCompare(cities[b].name));
  const nearbyLabel = de ? "Städte in der Nähe entdecken" : "Discover nearby cities";
  const browseLabel = de ? "Wohin?" : "Where to?";
  const directoryButton = useRef<HTMLButtonElement>(null);
  const cityPicker = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!pinScroll || !panelOpen || !matchMedia("(max-width: 767px)").matches) return;
    if (pinScroll.city ? !sameCity(pinScroll.city, place) || (live && !loaded) : !cluster) return;
    const frame = requestAnimationFrame(() => {
      if (cityPicker.current) scrollToGlobePreview(cityPicker.current, reduced);
      setPinScroll(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [pinScroll, panelOpen, place, live, loaded, cluster, reduced]);

  const publishParams = new URLSearchParams();
  if (place) placeToParams(place, publishParams);
  const activeLocations = useMemo(() => cities.flatMap((location, index) => {
    const active = live ? live.cities[index].homes || live.cities[index].searches : activity.some(item => item.city === index);
    return active ? [{ ...location, label: `${location.name}, ${countryName(location.country)}` }] : [];
  }), [activity, cities, live]);
  const nearby = place && cards && !cards.home.length && !cards.search.length
    ? activeLocations.map(location => ({ location, distance: distanceKm(place, location) }))
      .filter(({ location, distance }) => !sameCity(location, place) && distance <= 80)
      .sort((a,b) => a.distance - b.distance)[0]?.location
    : undefined;

  function revealDestination(destination: PlaceSuggestion) {
    travelTo(destination);
    requestAnimationFrame(() => cityPicker.current?.focus({ preventScroll: true }));
  }
  function dismissCityPicker() {
    setPinScroll(null);
    setShowDirectory(false);
    setCluster(undefined);
    if (place) chooseCity(null);
    else setDestinationPaused(false);
    const returnTarget = !place && opener.current?.isConnected ? opener.current : directoryButton.current;
    returnTarget?.focus({ preventScroll: true });
    opener.current = null;
  }

  function selectCityFromPicker(index: number, fromPin = false) {
    const destination = cities[index];
    revealDestination(destination);
    if (fromPin && matchMedia("(max-width: 767px)").matches) setPinScroll({ city: destination });
  }

  const heading = live || review?.inHomepage ? <h2 id="noticeglobe-heading" className={styles.heading}><img className={styles.lettering} src="/brand-lab/noticeglobe/heading.png" alt="The NoticeGlobe" /></h2>
        : <h1 id="noticeglobe-heading" className={styles.heading}><img className={styles.lettering} src="/brand-lab/noticeglobe/heading.png" alt="The NoticeGlobe" /></h1>;

  return <section className={`${styles.shell} ${live ? styles.integrated : ""} ${discovery ? styles.refined : ""}`} aria-labelledby="noticeglobe-heading" lang={de ? "de" : "en"}>
    {!discovery && <div className={styles.header}>
      {heading}
      {!artwork && <Link className="v6-link min-h-11 font-retro" href={`/explore?${explore}`}>Explore ›</Link>}
    </div>}
    {!artwork && !discovery && <div className={styles.toolbar}>
      <div className={styles.city}><label htmlFor="globe-city" className="sr-only">{de ? "Stadt" : "City"}</label>
        <PlaceInput key={city ?? "world"} id="globe-city" place={null} initialText={city === null ? undefined : cities[city].label} onChange={place => { if (place) chooseCity(cities.indexOf(place)); }} onClear={city === null ? undefined : () => chooseCity(null)} localPlaces={cities} placeholder={de ? "Weltweit" : "Worldwide"} />
      </div>
      <div className={styles.filters} aria-label={de ? "Aktivität" : "Activity"} role="group">
        {(["all","home","search"] as const).map(type => <button key={type} className="btn btn-secondary" aria-pressed={filter === type} onClick={() => {setFilter(type);setCluster(undefined);setDetail(undefined);rail.current?.scrollTo({left:0});}}>{labels[type]}</button>)}
      </div>
    </div>}
    <div className={`${styles.composition} ${side && !artwork && !discovery ? styles.side : ""}`}>
      <div className={discovery ? styles.discoveryLayout : undefined} data-open={panelOpen}>
      {discovery && heading}
      <section className={styles.globeSection} aria-label="NoticeGlobe">
        <div ref={stage} role={artwork ? undefined : "region"} className={styles.stage} data-dragging={dragging}
          aria-label={de ? "Globus mit Pfeiltasten drehen" : "Globe. Use arrow keys to rotate."} tabIndex={artwork ? undefined : 0}
          onFocus={() => setStageFocused(true)}
          onBlur={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) setStageFocused(false);
          }}
          onPointerDown={e => {
            if (artwork || (e.target as HTMLElement).closest("button") || (e.pointerType === "mouse" && e.button !== 0)) return;
            cancelAnimationFrame(turn.current);
            turn.current = 0;
            e.currentTarget.setPointerCapture(e.pointerId);
            pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
            setPinScroll(null);
            setDragging(true);
          }} onPointerMove={movePointer} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
          onKeyDown={e => {
            if (e.target !== stage.current || artwork) return;
            const key = e.key;
            if (!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home"].includes(key)) return;
            e.preventDefault();
            setPinScroll(null);
            setPaused(true);
            if (key === "Home") resetWorldwide();
            else move(key === "ArrowLeft" ? -12 : key === "ArrowRight" ? 12 : 0, key === "ArrowUp" ? 10 : key === "ArrowDown" ? -10 : 0);
          }}>
          <GlobeCanvas view={view} palette={review?.palette} sun={sun} night={night} onFailure={handleGlobeFailure} />
          {sun && night !== "previous" && !globeFailed && <NightLights view={view} sun={sun} baseline={night === "baseline"}
            shimmering={!rotationStopped && !artwork && !panelOpen && !showDirectory && !detail} />}
          {atmosphere === "thread" && !globeFailed && <GoldenThread view={view}
            running={inView && !artwork && !reduced && !paused && !destinationPaused && !dragging
              && !panelOpen && !detail && !cluster && markerInfo === null && !stageFocused && !showDirectory} />}
          {globeFailed && <p className={styles.globeUnavailable}>{de ? "Der Globus ist gerade nicht verfügbar." : "The globe is temporarily unavailable."}</p>}
          {!artwork && !globeFailed && markerGroups.map(group => {
            const names = group.indices.map(i => cities[i].name).join(", ");
            const { homes, searches } = group;
            const clustered = group.indices.length > 1;
            const label = clustered ? nearbyLabel : names;
            const selected = (selectedCity !== null && group.indices.includes(selectedCity))
              || Boolean(clustered && cluster && group.indices.every(index => cluster.includes(index)));
            const markerKey = [...group.indices].sort((a,b) => a-b).join("-");
            const tooltipX = clamp(group.x * stageWidth, 76, Math.max(76, stageWidth - 76));
            const kind = homes && searches ? "both" : homes ? "home" : "search";
            const activityLabel = kind === "both" ? (de ? "Angebote und Gesuche" : "Home offers and searches")
              : kind === "home" ? (de ? "Wohnungsangebote" : "Home offers") : (de ? "Wohnungsgesuche" : "Home searches");
            return <button type="button" className={styles.globeMarker} key={markerKey}
              style={{left:`${group.x * 100}%`,top:`calc(${group.y * 100}% - ${pixelPins ? pinSize / 2 : 0}px)`}}
              data-selected={selected} aria-label={pixelPins && !clustered ? `${label} · ${activityLabel}` : label} aria-controls={discovery && panelOpen ? "globe-discovery-panel" : undefined}
              aria-pressed={clustered ? undefined : selected}
              onMouseEnter={() => setMarkerInfo(markerKey)} onMouseLeave={event => { if (!event.currentTarget.matches(":focus-visible")) setMarkerInfo(null); }}
              onFocus={() => setMarkerInfo(markerKey)} onBlur={() => setMarkerInfo(null)}
              onClick={event => {
                if (!discovery) { show(group.items, group.indices, event.currentTarget); return; }
                opener.current = event.currentTarget;
                if (!clustered) { selectCityFromPicker(group.indices[0], true); return; }
                if (place) chooseCity(null);
                setDestinationPaused(true);
                setShowDirectory(false);
                setMarkerInfo(null);
                setCluster(group.indices);
                if (matchMedia("(max-width: 767px)").matches) setPinScroll({ city: null });
                requestAnimationFrame(() => cityPicker.current?.focus({ preventScroll: true }));
              }}>
              {discovery && markerInfo === markerKey && <span className={styles.markerTooltip} aria-hidden="true"
                style={{ "--tooltip-offset": `${tooltipX - group.x * stageWidth}px` } as CSSProperties}>{label}</span>}
              {pixelPins ? <span className={styles.pinStack} data-cluster={clustered}>
                {clustered && <PixelPin kind={kind === "both" ? "home" : kind} size={pinSize} />}
                <PixelPin kind={clustered && kind === "both" ? "search" : kind} size={pinSize} />
              </span> : <>
                {homes > 0 && <MarkerArt kind="home" size={22} />}
                {searches > 0 && <MarkerArt kind="search" size={22} />}
                {clustered && <span className={styles.clusterCue} aria-hidden="true" />}
              </>}
            </button>;
          })}
        </div>
        {!artwork && <>
          {discovery ? <div className={styles.discoveryTools}>
            <ReviewControl icon={rotationStopped ? "play" : "pause"}
              label={rotationStopped ? (de ? "Globus weiterdrehen" : "Resume globe") : (de ? "Globus anhalten" : "Pause globe")}
              disabled={reduced || globeFailed} pressed={paused || destinationPaused} onClick={() => { setDestinationPaused(false); setPaused(!rotationStopped); }} />
            <button type="button" ref={directoryButton} className="v6-link font-retro min-h-11" aria-expanded={showDirectory}
              aria-controls={showDirectory ? "globe-destination" : undefined} onClick={event => {
                if (showDirectory) { setShowDirectory(false); return; }
                opener.current = event.currentTarget;
                setShowDirectory(true);
                requestAnimationFrame(() => document.getElementById("globe-destination")?.focus({ preventScroll: true }));
              }}>{browseLabel}</button>
            {showDirectory && <div className={styles.destinationInput} onKeyDown={event => {
              if (event.key === "Escape" && !(event.target as HTMLElement).getAttribute("aria-expanded")?.includes("true")) {
                setShowDirectory(false);
                directoryButton.current?.focus({ preventScroll: true });
              }
            }}>
              <label className="sr-only" htmlFor="globe-destination">{browseLabel}</label>
              <PlaceInput id="globe-destination" place={null} inlineSuggestions
                placeholder={de ? "Stadt eingeben..." : "Enter a city..."} onChange={destination => { if (destination) revealDestination(destination); }} />
            </div>}
          </div> : <div className={styles.under}>
            <div className={styles.legend}><span><i className={styles.homePin} />{labels.home}</span><span><i className={styles.searchPin} />{labels.search}</span></div>
            <div className={styles.mapButtons}>
              <button className="btn btn-secondary" onClick={() => setPaused(!paused)} disabled={reduced} aria-pressed={paused}>{paused || reduced ? (de ? "Drehen" : "Rotate") : "Pause"}</button>
              <button className="btn btn-secondary" onClick={() => chooseCity(null)}>{de ? "Weltweit" : "Worldwide"}</button>
            </div>
          </div>}
          {!discovery && (cluster || detail) && <section ref={preview} tabIndex={-1} className={styles.preview} aria-label={de ? "Aktivität am Ort" : "Location activity"} onKeyDown={e => { if (e.key === "Escape") closePreview(); }}>
            <WindowTitleBar label={detail ? cities[detail.city].name : cluster?.map(index => cities[index].name).join(" · ")} />
            <div className={styles.previewBody}>
              <button className="v6-link font-retro min-h-11" onClick={detail && cluster ? () => setDetail(undefined) : closePreview}>{detail && cluster ? (de ? "‹ Zurück" : "‹ Back") : (de ? "Schliessen ×" : "Close ×")}</button>
              {detail ? <ActivityCard item={detail} de={de} detailed /> : shown.length ? <div className={styles.clusterCards}>{shown.map(item => <ActivityCard key={item.id} item={item} de={de} onOpen={() => {setDetail(item);preview.current?.focus();}} />)}</div> : <p>{de ? "Hier ist gerade nichts verfügbar." : "Nothing posted here just yet."}</p>}
            </div>
          </section>}
          {!discovery && <button className="v6-link min-h-11 font-retro" aria-expanded={showDirectory} onClick={() => setShowDirectory(!showDirectory)}>{de ? "Orte als Liste anzeigen" : "Browse cities as a list"}</button>}
          {!discovery && showDirectory && <ul className={styles.directory}>{cities.map((place,index) => <li key={place.label}><button className="v6-link min-h-11" onClick={() => chooseCity(index)}>{place.name}</button></li>)}</ul>}
        </>}
        {discovery && !live?.restricted && <NoticeGlobeMarketplace de={de} />}
      </section>

      {panelOpen && <section id="globe-discovery-panel" ref={cityPicker} tabIndex={-1}
        className={styles.postcardWindow} aria-labelledby="globe-postcard-title"
        onKeyDown={e => { if (e.key === "Escape") { e.preventDefault(); dismissCityPicker(); } }}>
        <WindowTitleBar label={<h3 id="globe-postcard-title">{place
          ? place.label.split(",").length > 2 ? place.label : `${place.name}, ${countryName(place.country)}` : cluster ? `${nearbyLabel}.` : browseLabel}</h3>}
          action={<button type="button" className="btn btn-secondary" aria-label={de ? "Vorschau schließen" : "Close discovery"} onClick={dismissCityPicker}>×</button>} />
        {place ? <div className={styles.postcardBody}>
          <div role="group" aria-label={de ? "Beiträge entdecken" : "Discovery categories"} className={styles.postcardTabs}>
            {(["home", "search"] as const).map(kind => <button key={kind} type="button"
              className={`btn ${activeTab === kind ? "btn-primary" : "btn-secondary"}`} aria-pressed={activeTab === kind}
              onClick={() => { setTab(kind); setSlide(0); }}>{latestLabels[kind]}</button>)}
          </div>
          {postcards.length ? (
            <div className={styles.postcardCard} aria-live="polite">
              {postcards[Math.min(slide, postcards.length - 1)]}
            </div>
          ) : live && !loaded ? <p role="status">{de ? "Beiträge werden geladen …" : "Loading listings…"}</p>
          : !cards ? <p role="status">{de ? "Beiträge sind gerade nicht verfügbar." : "Listings are temporarily unavailable."}</p>
          : cards.home.length || cards.search.length ? <p className={styles.emptyPostcard} role="status">
            {activeTab === "home"
              ? de ? "Hier gibt es gerade keine Wohnangebote." : "No homes on offer here just yet."
              : de ? "Hier gibt es gerade keine Wohnsuchen." : "No one is looking for a home here just yet."}
          </p>
          : <div className={styles.emptyPostcard}>
            <Mascot pose="sit" />
            <h4>{de ? "Hier hat noch niemand gebrüllt." : "Not a roar here yet."}</h4>
            <p>{de ? "Hier gibt es gerade keine Angebote oder Gesuche. Vielleicht bist du die erste Person?" : "No homes or home searches here at the moment. Perhaps you'll be the first?"}</p>
            <PublishingQuickStart kind="search" locale={de ? "de" : "en"} prefill={publishParams.toString()}
              className="v6-link font-retro min-h-11">{de ? "Gesuch veröffentlichen ›" : "Post a home search ›"}</PublishingQuickStart>
            {nearby && <button type="button" className="v6-link font-retro min-h-11" onClick={() => revealDestination(nearby)}>
              {de ? `Wie wäre es mit ${nearby.name}?` : `How about ${nearby.name}?`}
            </button>}
          </div>}

          {cards && (
            <div className={styles.postcardFooter}>
              {postcards.length > 1 && <div className={styles.postcardArrows}>
                <button type="button" className="btn btn-secondary" aria-label={de ? "Vorheriger Beitrag" : "Previous listing"}
                  disabled={slide === 0} onClick={() => setSlide(slide - 1)}>‹</button>
                <button type="button" className="btn btn-secondary" aria-label={de ? "Nächster Beitrag" : "Next listing"}
                  disabled={slide >= postcards.length - 1} onClick={() => setSlide(slide + 1)}>›</button>
              </div>}
              {!live?.restricted && <Link className={`v6-link font-retro ${styles.contextLink}`} href={`/explore?${cityLink}`}>{activeTab === "home"
                ? de ? `Alle Angebote in ${place.name} ›` : `See all homes in ${place.name} ›`
                : de ? `Alle Gesuche in ${place.name} ›` : `See all searches in ${place.name} ›`}</Link>}
            </div>
          )}

        </div> : <ul className={styles.postcardChoices}>{cityChoices.map(index =>
          <li key={cities[index].label}><button type="button" className="v6-link" onClick={() => selectCityFromPicker(index, true)}>
            {cities[index].name} <span aria-hidden="true">›</span>
          </button></li>)}
          {!cityChoices.length && <li>{de ? "Gerade sind keine Orte verfügbar." : "No cities are available right now."}</li>}
        </ul>}
      </section>}
      </div>
      {discovery ? <div className={styles.activity}>
        {live?.unavailable && <p className="text-center text-sm" role="status">{de ? "Orte sind gerade nicht verfügbar." : "City activity is temporarily unavailable."}</p>}
        {(review?.state === "empty" || (live && !live.unavailable && !live.cities.some(location => location.homes || location.searches))) &&
          <p className="text-center text-sm">{de ? "Auf dem Globus gibt es gerade keine Beiträge." : "There are no active listings on the globe yet."}</p>}
        {review?.inHomepage && <p className="text-xs text-ink-muted">{de ? "Lokale Vorschau · fiktive Beiträge" : "Local preview · fictional listings"}</p>}
      </div> : !artwork && <section className={styles.activity} aria-labelledby="globe-recent">
        <div className={styles.activityHeading}><h2 id="globe-recent">{de ? "Kürzlich geteilt" : "Recent activity"}{city !== null ? ` · ${cities[city].name}` : ""}</h2>
          {recent.length > 3 && <div className={styles.railButtons}>
            <button className="btn btn-secondary" aria-label={de ? "Vorherige Beiträge" : "Previous posts"} onClick={() => rail.current?.scrollBy({left:-rail.current.clientWidth,behavior:reduced ? "instant" : "smooth"})}>‹</button>
            <button className="btn btn-secondary" aria-label={de ? "Weitere Beiträge" : "Next posts"} onClick={() => rail.current?.scrollBy({left:rail.current.clientWidth,behavior:reduced ? "instant" : "smooth"})}>›</button>
          </div>}
        </div>
        {recent.length ? <div className={styles.rail} ref={node => { rail.current = node; }}>{recent.map(item => <ActivityCard key={item.id} item={item} de={de} onOpen={() => show([item],[item.city],document.activeElement as HTMLElement)} />)}</div>
          : <p className={styles.empty}>{de ? "Hier ist gerade nichts verfügbar." : "Nothing posted here just yet."} <Link className="v6-link" href={filter === "search" ? (de ? "/?action=find&lang=de" : "/?action=find") : "/post"}>{de ? "Erstelle den ersten Beitrag ›" : "Start with a post ›"}</Link></p>}
      </section>}
    </div>
    {!live && !review?.inHomepage && <aside className={styles.review} aria-label="Prototype controls">
      <strong>{de ? "Lokale Vorschau · fiktive Beiträge" : "Local prototype · fictional listings"}</strong>
      {!artwork && !discovery && <><button className="v6-link" onClick={() => setSide(!side)}>{side ? "A · Activity below" : "B · Activity alongside"}</button><button className="v6-link" onClick={() => {setBerlin(!berlin);chooseCity(null);}}>{berlin ? "Worldwide sample" : "Berlin-first sample"}</button></>}
      <Link className="v6-link" href={artwork ? "/brand-lab/noticeglobe" : "/brand-lab/noticeglobe?view=art"}>{artwork ? "Back to interactive globe" : "Enlarged artwork ›"}</Link>
      {review ? <Link className="v6-link" href="/brand-lab/noticeglobe">Original prototype ›</Link>
        : <Link className="v6-link" href={de ? "/brand-lab/noticeglobe" : "/brand-lab/noticeglobe?lang=de"}>{de ? "English" : "Deutsch"}</Link>}
    </aside>}
    {!live && !review && !artwork && <details className={styles.comparison}><summary className="font-retro">Noticeboard · Explore · NoticeGlobe</summary>
      <img src="/landing/noticeboard-artwork-outlined-compact.webp" alt="The Noticeboard" />
      <img src="/landing/explore-outlined.webp" alt="Explore" />
    </details>}
  </section>;
}

export function NoticeGlobeMarketplace({ de }: { de: boolean }) {
  return (
    <nav className={styles.marketplaceLinks} aria-label={de ? "Entdecken" : "Explore marketplace"}>
      <Link className="btn btn-primary" href={de ? "/explore?tab=homes&lang=de" : "/explore?tab=homes"}>{de ? "Alle Angebote ansehen ›" : "See all homes ›"}</Link>
      <Link className="btn btn-primary" href={de ? "/explore?tab=people&lang=de" : "/explore?tab=people"}>{de ? "Alle Gesuche ansehen ›" : "See all searches ›"}</Link>
    </nav>
  );
}

function ReviewControl({ icon, label, onClick, pressed, disabled }: {
  icon: "play" | "pause"; label: string;
  onClick: () => void; pressed?: boolean; disabled?: boolean;
}) {
  return <button type="button" className={styles.rotationButton} aria-label={label} title={label}
    aria-pressed={pressed} disabled={disabled} onClick={onClick}><ReviewIcon name={icon} /></button>;
}


function PixelPin({ kind, size }: { kind: "home" | "search" | "both"; size: number }) {
  return <img aria-hidden="true" alt="" width={22} height={26} style={{ height: size, width: "auto" }}
    className={styles.markerArt} src={`/brand-lab/noticeglobe/pin-${kind}.png${kind === "home" ? "" : "?v=approved-mane"}`} />;
}

function MarkerArt({ kind, size }: { kind: "home" | "search"; size: number }) {
  return <img aria-hidden="true" alt="" width={size} height={size} className={styles.markerArt}
    src={`/brand-lab/noticeglobe/marker-${kind === "home" ? "house" : "lion"}.png`} />;
}
