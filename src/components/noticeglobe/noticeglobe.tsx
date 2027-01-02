"use client";

import { lazy, Suspense, useCallback, useEffect, useMemo, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { AllPlacesLink } from "@/components/explore/all-places-link";
import { useRouter } from "next/navigation";
import type { NoticeGlobeApplicationAction } from "@/lib/noticeglobe-application";
import { emptyNoticeGlobeCopy, noticeGlobePinKind } from "@/lib/noticeglobe-empty-state";
import { citySurroundings, destinationScopeName } from "@/lib/noticeglobe-scope";
import { noticeGlobeCityKey } from "@/lib/noticeglobe-featured";
import type { DestinationLocation } from "@/lib/noticeglobe-destinations";
import type { GlobeCity, GlobeFilter } from "@/lib/noticeglobe";
import { countryName } from "@/lib/explore-locations";
import { Mascot } from "@/components/brand/mascot";
import { PublishingQuickStart } from "@/components/publishing-quick-start";
import type { PlaceSuggestion } from "@/lib/geo";
import { PlaceInput, placeToParams } from "@/components/place-input";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { followLink } from "@/lib/window-history";
import { cities as fixtureCities, sampleActivity, type Activity } from "./fixtures";
import { drawGlobe, globeSize, projectVisibleDestination, type View, type GlobePalette } from "./projection";
import { IllustratedCard } from "./illustrated-card";
import { ShootingStar, StarWish, type StarHandle } from "./shooting-star";
import { nightLights, subsolarPoint, type GlobeAtmosphere, type GlobeNight } from "./atmosphere";
import { ClusterMenu } from "./cluster-menu";
import { PhotoTurns } from "@/components/listing-photograph";
import { PinLabel } from "./pin-label";
import { animatePostcard, postcardEase, postcardFrame, postcardTiming, type ScreenPoint } from "./postcard-transition";
import { fitDesktopGlobePreview, scrollToGlobePreview } from "./preview-scroll";
import { ReviewIcon } from "./review-icons";
import { cities as townsByCity, closestZoom, groupView, namesFrom, nameSides, pinRoom, turned, zoomed } from "@/components/explore/map/globe-zoom";

import { TURN_TO_BERLIN } from "../homepage-story";
import { pageScrollRegion } from "@/lib/app-scroll";
import styles from "./noticeglobe.module.css";
import type { PostcardLight, PostcardSeason } from "./postcard-world";

const CityPostcard = lazy(() => import("./city-postcard").then(module => ({ default: module.CityPostcard })));


const overview: View = { lat: 41, lng: 13.405 };
type CityIdentity = Pick<PlaceSuggestion, "name" | "country"> & Partial<Pick<PlaceSuggestion, "lat" | "lng">>;
const sameCity = (a: CityIdentity | null, b: CityIdentity | null) =>
  Boolean(a && b && noticeGlobeCityKey(a.name, a.country) === noticeGlobeCityKey(b.name, b.country)
    && (a.lat === undefined || a.lng === undefined || b.lat === undefined || b.lng === undefined
      || distanceKm({ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng }) <= 40));

function distanceKm(a: Pick<PlaceSuggestion, "lat" | "lng">, b: Pick<PlaceSuggestion, "lat" | "lng">) {
  const lat = (b.lat - a.lat) * Math.PI / 180;
  const lng = (b.lng - a.lng) * Math.PI / 180;
  const h = Math.sin(lat / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(lng / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

const covers = new Set<string>();
/** Starts on the first home's photo before its card is there. The card then finds it in the browser. */
function expectCover(url: string | undefined) {
  if (!url || covers.has(url)) return;
  covers.add(url);
  const photo = new Image();
  photo.fetchPriority = "high";
  photo.onerror = () => covers.delete(url);
  photo.src = url;
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
type Filter = GlobeFilter;
type Review = { cards: Record<string, ReactNode>; selected: number; markerSize: 24 | 28 | 32; previousMarkers?: boolean; automatic?: boolean; inHomepage?: boolean; state?: string; palette?: GlobePalette; atmosphere?: GlobeAtmosphere; utc?: number; view?: View; night?: GlobeNight; still?: boolean };
/** `cover`: the photo on the first home's card. */
type LiveCity = { cover?: string } & Omit<GlobeCity, "homes" | "searches" | "latestHomeAt" | "latestSearchAt"> & { homes: boolean; searches: boolean; featured?: boolean; kind?: "city" | "region"; locations?: DestinationLocation[] };
type CityActivity = {
  submittedAt?: number;
  application: (NoticeGlobeApplicationAction & { heading?: string }) | null;
};
type LiveGlobe = { mobileVerticalOffers?: boolean; panoramaPlace?: PlaceSuggestion; area?: string; artworkUrl?: string; inviteCode?: string; quietArtwork?: boolean | "balanced" | "architecture"; postcardLighting?: PostcardLight; postcardSeason?: PostcardSeason; sceneryPaused?: boolean; reviewOnly?: boolean; activity?: CityActivity; cities: LiveCity[]; destination?: PlaceSuggestion; selected: number | null; loaded: CityIdentity | null; cards: Record<"home" | "search", ReactNode[]> | null; automatic?: boolean; initialTab?: "home" | "search"; unavailable: boolean; restricted?: boolean };

export function GlobeCanvas({ view, palette, sun, night, onFailure, onReady }: { view: View; palette?: GlobePalette; sun?: View; night: GlobeNight; onFailure: () => void; onReady?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [mask, setMask] = useState<Uint8ClampedArray>();
  const frame = useRef<ImageData>(null);
  const painted = useRef(false);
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
    if (!ctx) { onFailure(); return; }
    if (!mask) return;
    frame.current ??= ctx.createImageData(globeSize, globeSize);
    drawGlobe(ctx, mask, view, frame.current, palette, sun, night);
    if (!painted.current) {
      painted.current = true;
      onReady?.();
    }
  }, [mask, view, palette, sun, night, onReady, onFailure]);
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

export function NoticeGlobe({ de, initialSide = false, initialBerlin = false, artwork = false, live, review, onDestinationChange }: {
  de: boolean; initialSide?: boolean; initialBerlin?: boolean; artwork?: boolean; live?: LiveGlobe; review?: Review; onDestinationChange?: (destination: PlaceSuggestion | null) => void;
}) {
  const router = useRouter();
  const baseCities = live?.cities ?? fixtureCities;
  const contextCity = live?.reviewOnly ? live.destination : undefined;
  const cities = useMemo(() => contextCity && !baseCities.some(city => sameCity(city, contextCity))
    ? [...baseCities, { ...contextCity, featured: true, homes: false, searches: false }] : baseCities,
  [baseCities, contextCity]);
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
  const [globeReady, setGlobeReady] = useState(false);
  const handleGlobeReady = useCallback(() => setGlobeReady(true), []);
  const [reduced, setReduced] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [cluster, setCluster] = useState<number[]>();
  const [expansion, setExpansion] = useState<{
    key: string; x: number; y: number; destinations: PlaceSuggestion[]; trigger: HTMLButtonElement;
  }>();
  const closeExpansion = useCallback(() => setExpansion(undefined), []);
  const [inView, setInView] = useState(false);
  /** The walk below begins in Berlin, so the globe stays there while the walk is in view. */
  const [inBerlin, setInBerlin] = useState(false);
  const [stageWidth, setStageWidth] = useState(455);
  const [markerInfo, setMarkerInfo] = useState<string | null>(null);
  const [detail, setDetail] = useState<Activity>();
  const [stageFocused, setStageFocused] = useState(false);
  const [showDirectory, setShowDirectory] = useState(false);
  const refreshActivity = Boolean(live && !live.reviewOnly);
  useEffect(() => {
    if (!refreshActivity || !inView || dragging || expansion) return;
    const interval = window.setInterval(() => {
      if (!document.hidden) router.refresh();
    }, 120_000);
    return () => window.clearInterval(interval);
  }, [refreshActivity, inView, dragging, expansion, router]);
  const stage = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLElement>(null);
  const preview = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const turn = useRef(0);
  const pointers = useRef(new Map<number, {x: number; y: number; onPin?: boolean}>());
  /** The homepage's globe comes as close as it takes to tell the cities apart. */
  const zoomable = Boolean(live) && !artwork;
  const pinched = useRef(false);
  const star = useRef<StarHandle>(null);
  /** A press that began on the shooting star. Without moving on it's a catch, otherwise it turns the globe as anywhere else. */
  const onStar = useRef<{ x: number; y: number; held: boolean }>(undefined);
  const [wish, setWish] = useState<{ x: number; y: number }>();
  const wished = useCallback(() => setWish(undefined), []);
  function starNear(e: PointerEvent<HTMLDivElement>) {
    const at = wish ? undefined : star.current?.at();
    if (!at) return false;
    const box = e.currentTarget.getBoundingClientRect();
    return Math.hypot(e.clientX - box.left - at.x * box.width, e.clientY - box.top - at.y * box.height) < (e.pointerType === "mouse" ? 20 : 32);
  }
  const zoom = view.zoom ?? 1;
  const closeUp = zoom > 1;
  const closest = useMemo(() => zoomable ? closestZoom(townsByCity((live?.cities ?? []).map(({ lat, lng, homes, searches }) =>
    ({ lat, lng, count: Number(homes) + Number(searches) }))), stageWidth) : 1,
  [zoomable, live?.cities, stageWidth]);
  const labels = { all: de ? "Alle" : "All", home: de ? "Zuhause" : "Homes", search: de ? "Suchende" : "People looking" };

  const cityTabLabels = { home: de ? "Wohnangebote" : "Home Offers", search: de ? "Wohnungssuchende" : "Home Seekers" };

  const activity = useMemo(() => (live || review?.state === "empty" || review?.state === "unavailable" ? [] : sampleActivity).filter(item => {
    // Local fixtures exercise both single-category empty states.
    if (review && ((fixtureCities[item.city].name === "Melbourne" && item.kind === "search")
      || (fixtureCities[item.city].name === "Tokyo" && item.kind === "home"))) return false;
    return !berlin || item.city === 0 || (item.city === 1 && item.rank < 10);
  }), [live, review, berlin]);
  const filtered = activity.filter(item => filter === "all" || filter === item.kind);
  const recent = activity.filter(item => city === null || item.city === city);
  const shown = cluster ? filtered.filter(item => cluster.includes(item.city)) : [];

  function listingsHref(destination: PlaceSuggestion | null, area?: string) {
    const params = new URLSearchParams();
    if (de) params.set("lang", "de");
    if (live?.mobileVerticalOffers) params.set("offerLayout", "vertical");
    if (live?.inviteCode) { params.set("invite", live.inviteCode); params.set("browse", "1"); }
    if (destination) {
      params.set("globeCity", destination.name);
      params.set("globeCountry", destination.country);
      params.set("globeLat", destination.lat.toFixed(5));
      params.set("globeLng", destination.lng.toFixed(5));
      if (area) params.set("globeArea", area);
    }
    return params.size ? `/?${params}` : "/";
  }
  function updateListings(destination: PlaceSuggestion | null, area?: string) {
    if (live && !live.reviewOnly) router.replace(listingsHref(destination, area), { scroll: false });
  }
  /** A city's homes and their first photo can load while the pointer is on its pin, or a finger still on it. */
  function expect(index: number) {
    if (!live || live.reviewOnly || live.restricted || index === city) return;
    expectCover(live.cities[index]?.cover);
    router.prefetch(listingsHref(cities[index]), { kind: "full" });
  }
  function chooseCity(index: number | null) {
    travelTo(index === null ? null : cities[index] ?? null);
  }

  function travelTo(destination: PlaceSuggestion | null, preserveView = false, area?: string) {
    setExpansion(undefined);
    expectCover(live?.cities.find(city => sameCity(city, destination))?.cover);
    if (!initialPreview || destination !== null) updateListings(destination, area);
    setTab(null);
    setSlide(0);
    setPlace(destination);
    onDestinationChange?.(destination);
    setInitialPreview(false);
    setDestinationPaused(Boolean(destination));
    setMarkerInfo(null);
    setShowDirectory(false);
    setCluster(undefined);
    setDetail(undefined);
    rail.current?.scrollTo({ left: 0 });
    if (preserveView) {
      cancelAnimationFrame(turn.current);
      turn.current = 0;
    } else {
      const centre = destination ?? overview;
      animateView({ lat: centre.lat, lng: centre.lng, zoom: destination ? zoom : 1 }, 370);
    }
  }

  function animateView(target: View, duration: number, then?: () => void) {
    cancelAnimationFrame(turn.current);
    turn.current = 0;
    if (reduced) { setView(target); if (then) requestAnimationFrame(then); return; }
    const start = view;
    const began = performance.now();
    const delta = ((target.lng - start.lng + 540) % 360) - 180;
    function tick(now: number) {
      const progress = Math.min(1, (now - began) / duration);
      const eased = 1 - (1 - progress) ** 3;
      setView({ lat: start.lat + (target.lat - start.lat) * eased, lng: start.lng + delta * eased,
        zoom: (start.zoom ?? 1) + ((target.zoom ?? 1) - (start.zoom ?? 1)) * eased });
      turn.current = progress < 1 ? requestAnimationFrame(tick) : 0;
      if (progress === 1 && then) requestAnimationFrame(then);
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
    if (!inView || inBerlin || closeUp || globeFailed || artwork || reduced || paused || destinationPaused || expansion || dragging || detail || markerInfo !== null || stageFocused) return;
    // Like the real earth with north on top: the land moves from left to right.
    const interval = setInterval(() => {
      if (!document.hidden && !turn.current) setView(v => ({...v, lng: (v.lng - .17) % 360}));
    }, 55);
    return () => clearInterval(interval);
  }, [inView, inBerlin, closeUp, globeFailed, artwork, reduced, paused, destinationPaused, expansion, dragging, detail, markerInfo, stageFocused]);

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

  // Most people pick Berlin. Its photo also wakes up the server for the others.
  const berlinCover = live?.cities.find(city => city.country === "DE" && city.name === "Berlin")?.cover;
  useEffect(() => { if (inView && globeReady) expectCover(berlinCover); }, [inView, globeReady, berlinCover]);

  function move(dx: number, dy: number) {
    const near = view.zoom ?? 1;
    setView(v => ({ ...v, lng: (v.lng + dx / near) % 360, lat: clamp(v.lat + dy / near, -85, 85) }));
  }
  /** Zooms while the land at this point on the screen stays where it is. */
  function zoomAt(by: number, x: number, y: number) {
    const box = stage.current!.getBoundingClientRect();
    const at = { x: (x - box.left) / box.width - .5, y: (y - box.top) / box.height - .5 };
    cancelAnimationFrame(turn.current);
    turn.current = 0;
    setExpansion(undefined);
    setMarkerInfo(null);
    setView(now => zoomed(now, (now.zoom ?? 1) * by, closest, at));
  }
  /** One step closer or further, as on Explore. The nearest place comes along, and where several share a pin counts as nearer, because there's more to see. */
  function zoomStep(way: 1 | -1) {
    setExpansion(undefined);
    setMarkerInfo(null);
    const away = (group: (typeof markerGroups)[number]) => Math.hypot(group.x - .5, group.y - .5) / group.indices.length;
    const nearest = way > 0 ? [...markerGroups].sort((a, b) => away(a) - away(b))[0] : undefined;
    const city = nearest && cities[nearest.indices[0]];
    animateView({
      lat: city ? (view.lat + city.lat) / 2 : view.lat,
      lng: city ? view.lng + (((city.lng - view.lng + 540) % 360) - 180) / 2 : view.lng,
      zoom: clamp(zoom * 2 ** way, 1, closest),
    }, 260);
  }
  const pair = () => {
    const [a, b] = [...pointers.current.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.max(30, Math.hypot(a.x - b.x, a.y - b.y)) };
  };
  // One finger and the wheel scroll the page. Only two fingers, on a screen or a trackpad, belong to the globe.
  const squeeze = useRef<(event: WheelEvent) => void>(undefined);
  useEffect(() => { squeeze.current = event => zoomAt(2 ** (-event.deltaY * (event.deltaMode ? 40 : 5) / 450), event.clientX, event.clientY); });
  useEffect(() => {
    const box = stage.current;
    if (!box || !zoomable) return;
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      squeeze.current?.(event);
    };
    const touch = (event: TouchEvent) => { if (event.touches.length > 1 && event.cancelable) event.preventDefault(); };
    box.addEventListener("wheel", wheel, { passive: false });
    box.addEventListener("touchstart", touch, { passive: false });
    box.addEventListener("touchmove", touch, { passive: false });
    return () => {
      box.removeEventListener("wheel", wheel);
      box.removeEventListener("touchstart", touch);
      box.removeEventListener("touchmove", touch);
    };
  }, [zoomable]);
  function movePointer(e: PointerEvent<HTMLDivElement>) {
    const previous = pointers.current.get(e.pointerId);
    if (!previous) {
      if (e.pointerType === "mouse") e.currentTarget.toggleAttribute("data-star", starNear(e));
      return;
    }
    if (onStar.current?.held && pointers.current.size === 1) {
      if (Math.hypot(e.clientX - onStar.current.x, e.clientY - onStar.current.y) < 8) return;
      onStar.current.held = false;
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragging(true);
    }
    const was = pointers.current.size === 2 ? pair() : undefined;
    pointers.current.set(e.pointerId, {...previous, x:e.clientX, y:e.clientY});
    if (was) {
      const is = pair();
      setView(now => turned(now, (is.x - was.x) / stageWidth, (is.y - was.y) / stageWidth));
      zoomAt(is.apart / was.apart, is.x, is.y);
    } else if (pointers.current.size === 1 && !previous.onPin) {
      if (closeUp) setView(now => turned(now, (e.clientX - previous.x) / stageWidth, (e.clientY - previous.y) / stageWidth));
      else move(-(e.clientX - previous.x) * .47, (e.clientY - previous.y) * .4);
    }
  }
  function release(e: PointerEvent<HTMLDivElement>) {
    // A finger that began on a pin goes on for the globe.
    if (e.type === "lostpointercapture" && e.target !== e.currentTarget) return;
    pointers.current.delete(e.pointerId);
    if (onStar.current?.held) {
      onStar.current.held = false;
      const at = e.type === "pointerup" ? star.current?.at() : undefined;
      if (at) { star.current?.take(); setWish(at); e.currentTarget.removeAttribute("data-star"); }
    }
    if (!pointers.current.size) setDragging(false);
  }
  const markerGroups: {x:number; y:number; indices:number[]; items:Activity[]; homes:number; searches:number; dot?:boolean}[] = [];
  for (const [index, place] of cities.entries()) {
    const items = (review ? activity : filtered).filter(item => item.city === index);
    const homes = live ? Number("homes" in place && place.homes) : items.filter(item => item.kind === "home").length;
    const searches = live ? Number("searches" in place && place.searches) : items.length - homes;
    if (!homes && !searches && !("featured" in place && place.featured) && !sameCity(place, live?.destination ?? null)) continue;
    const dot = projectVisibleDestination(place.lat, place.lng, view);
    if (!dot) continue;
    markerGroups.push({x:dot.x,y:dot.y,indices:[index],items,homes,searches});
  }

  // Match the hit areas rather than a fixed geographical radius. Keep the
  // selected city's marker anchored to its real position.
  const hitWidth = (group: (typeof markerGroups)[number]) =>
    group.dot ? 28 : !pixelPins && group.homes && group.searches ? 52 : 44;
  const isBerlin = (group: (typeof markerGroups)[number]) =>
    group.indices.some(index => cities[index].country === "DE" && cities[index].name === "Berlin");
  if (!discovery) {
    for (let i = 0; i < markerGroups.length; i++) {
      const group = markerGroups[i];
      for (let j = i + 1; j < markerGroups.length; j++) {
        const other = markerGroups[j];
        if (Math.abs(group.x - other.x) * stageWidth >= (hitWidth(group) + hitWidth(other)) / 2 + 4
          || Math.abs(group.y - other.y) * stageWidth >= 48) continue;
        const anchor = other.indices.includes(selectedCity ?? -1) ? other : group.indices.includes(selectedCity ?? -1) ? group : null;
        const size = group.indices.length + other.indices.length;
        group.x = anchor?.x ?? (group.x * group.indices.length + other.x * other.indices.length) / size;
        group.y = anchor?.y ?? (group.y * group.indices.length + other.y * other.indices.length) / size;
        group.indices.push(...other.indices);
        group.items.push(...other.items);
        group.homes += other.homes;
        group.searches += other.searches;
        markerGroups.splice(j, 1);
        i = -1;
        break;
      }
    }
  }

  const featurePriority = (group: (typeof markerGroups)[number]) =>
    Number(group.indices.some(index => "featured" in cities[index] && cities[index].featured));

  if (discovery) {
    const placed: typeof markerGroups = [];
    const ordered = [...markerGroups].sort((a,b) =>
      Number(b.indices.includes(selectedCity ?? -1)) - Number(a.indices.includes(selectedCity ?? -1))
      || Number(isBerlin(b)) - Number(isBerlin(a))
      || Number(Boolean(b.homes || b.searches)) - Number(Boolean(a.homes || a.searches))
      || featurePriority(b) - featurePriority(a));
    const fullByRegion = new Map<number, number>();
    const markerY = (group: (typeof markerGroups)[number]) =>
      group.y * stageWidth - (pixelPins && !group.dot ? pinSize / 2 : 0);
    for (const group of ordered) {
      const collision = () => placed.find(other =>
        Math.hypot((group.x - other.x) * stageWidth, markerY(group) - markerY(other)) < (closeUp ? pinRoom : (hitWidth(group) + hitWidth(other)) / 2));
      const center = cities[group.indices[0]];
      const region = Math.floor((center.lng + 180) / 55) + (center.lat < 0 ? 8 : 0);
      const full = fullByRegion.get(region) ?? 0;
      const priority = group.indices.includes(selectedCity ?? -1) || isBerlin(group);
      group.dot = !closeUp && !priority && (full >= 2 || Boolean(collision()));
      const nearby = collision();
      if (nearby) {
        // Keep the marker on an existing destination while retaining every
        // destination's own coordinates for the next projection and selection.
        nearby.indices.push(...group.indices);
        nearby.homes += group.homes;
        nearby.searches += group.searches;
        continue;
      }
      if (!group.dot) fullByRegion.set(region, full + 1);
      placed.push(group);
    }
    markerGroups.splice(0, markerGroups.length, ...placed);
  }

  const nameSideOf = zoom >= namesFrom ? nameSides(markerGroups.map(({ x, y, indices }) =>
    ({ x, y, name: indices.length > 1 ? undefined : cities[indices[0]].name })), stageWidth) : [];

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
  const loaded = live && (live.reviewOnly || sameCity(live.loaded, place));
  const cards = live ? (loaded ? live.cards : null) : review && review.state !== "unavailable" ? {
    home: recent.filter(item => item.city === city && item.kind === "home").map(item => review.cards[item.id]),
    search: recent.filter(item => item.city === city && item.kind === "search").map(item => review.cards[item.id]),
  } : null;
  const markerCity = city === null ? undefined : live?.cities[city];
  const locations = markerCity?.locations ?? [];
  const surroundingScope = Boolean(markerCity && citySurroundings(markerCity));
  const destinationTitle = place ? destinationScopeName({ ...place, kind: markerCity?.kind, locations }, undefined, de) : "";
  const listingScopeTitle = place ? destinationScopeName({ ...place, kind: markerCity?.kind, locations }, live?.area, de) : "";
  const searchOnly = cards
    ? !cards.home.length && cards.search.length > 0
    : markerCity?.searches && !markerCity.homes;
  const activeTab = tab ?? (searchOnly ? "search" : "home");
  const genuineCards = cards?.[activeTab] ?? [];
  const categories = (["home", "search"] as const).map(kind => {
    const listings = cards?.[kind] ?? [];
    const illustration = live && place && !live.restricted && cards && live.area !== "surroundings"
      ? <IllustratedCard key="illustration" place={place} category={kind} de={de} />
      : null;
    return { kind, postcards: illustration ? [...listings, illustration] : listings };
  });
  const postcards = categories[activeTab === "home" ? 0 : 1].postcards;
  const visibleSlide = Math.min(slide, postcards.length - 1);
  const hasPostings = cards ? genuineCards.length > 0
    : Boolean(activeTab === "home" ? markerCity?.homes : markerCity?.searches);
  const cityLink = new URLSearchParams({ tab: activeTab === "home" ? "homes" : "people" });
  if (place) {
    cityLink.set("boardCity", place.name);
    cityLink.set("boardCountry", place.country);
    cityLink.set("boardLat", String(place.lat));
    cityLink.set("boardLng", String(place.lng));
    if (markerCity) {
      cityLink.set("boardDestination", "1");
      if (live?.area) cityLink.set("boardDestinationArea", live.area);
    }
  }
  if (de) cityLink.set("lang", "de");
  // Explore's switch leads on to the cards. Without posts there's nothing to put on a map.
  if (live && genuineCards.length) cityLink.set("view", "map");
  const marketplaceLabel = (kind: "home" | "search") => de
    ? `Alle ${kind === "home" ? "Angebote" : "Gesuche"} in ${listingScopeTitle} ›`
    : `See all ${kind === "home" ? "homes" : "home seekers"} ${live?.area === "surroundings" ? `around ${place?.name}` : `in ${listingScopeTitle}`} ›`;
  const rotationStopped = paused || inBerlin || closeUp || destinationPaused || Boolean(expansion) || reduced || dragging || markerInfo !== null || stageFocused || !inView || globeFailed;
  const panelOpen = discovery && Boolean(place);
  const nearbyLabel = de ? "Reiseziele" : "Destinations";
  const browseLabel = de ? "Wohin?" : "Where to?";
  const directoryButton = useRef<HTMLButtonElement>(null);
  const cityPicker = useRef<HTMLElement>(null);
  const globeSection = useRef<HTMLElement>(null);
  const globeHeading = useRef<HTMLHeadingElement>(null);
  const globeAnimations = useRef<Animation[]>([]);
  const recenterFrom = useRef<number | null>(null);
  const stopScroll = useRef<(() => void) | undefined>(undefined);
  const panelAnimation = useRef<Animation | null>(null);
  const pendingOpening = useRef<{ point?: { x: number; y: number }; stageLeft?: number; switching: boolean; interrupted?: Keyframe; scroll: boolean } | null>(null);
  const [opening, setOpening] = useState(false);
  const [openingRequest, setOpeningRequest] = useState(0);
  const [closing, setClosing] = useState(false);
  /** Where the window comes from: the pin on the globe. */
  const windowOrigin = useRef<ScreenPoint | undefined>(undefined);
  const markerFor = (destination: PlaceSuggestion | null) => {
    const index = cities.findIndex(city => sameCity(city, destination));
    if (index < 0) return undefined;
    return Array.from(stage.current?.querySelectorAll<HTMLButtonElement>("[data-pin-cities]") ?? [])
      .find(button => button.dataset.pinCities?.split(" ").includes(String(index)));
  };

  function pinPosition(destination: PlaceSuggestion | null) {
    if (!destination || !stage.current) return undefined;
    const point = projectVisibleDestination(destination.lat, destination.lng, view);
    if (!point) return undefined;
    const box = stage.current.getBoundingClientRect();
    return { x: box.left + point.x * box.width, y: box.top + point.y * box.height };
  }

  function startOpening(destination: PlaceSuggestion, trigger?: HTMLElement, scroll = false) {
    const interrupted = panelAnimation.current && cityPicker.current ? postcardFrame(cityPicker.current) : undefined;
    panelAnimation.current?.cancel();
    panelAnimation.current = null;
    stopScroll.current?.();
    setClosing(false);
    setOpening(!reduced);
    const origin = trigger && stage.current?.contains(trigger) ? trigger : undefined;
    const point = origin ? pinPosition(destination) : undefined;
    if (origin && !reduced) {
      (origin.querySelector("[data-pin-visual], img") ?? origin).animate(
        [{ opacity: 1 }, { opacity: .68 }, { opacity: 1 }],
        { duration: 165, easing: "ease-out" },
      );
    }
    windowOrigin.current = point;
    returned.current = null;
    if (inWindow) { setOpening(false); return Boolean(point); }
    pendingOpening.current = { point, stageLeft: stage.current?.getBoundingClientRect().left, switching: panelOpen, interrupted, scroll };
    setOpeningRequest(request => request + 1);
    return Boolean(point);
  }

  useLayoutEffect(() => {
    const next = pendingOpening.current;
    const element = cityPicker.current;
    const viewport = matchMedia("(max-width: 979px)");
    const stageElement = stage.current;
    const previousLeft = next?.stageLeft ?? recenterFrom.current;
    recenterFrom.current = null;
    if (!reduced && !viewport.matches && previousLeft != null && stageElement) {
      globeAnimations.current.forEach(animation => animation.cancel());
      const dx = previousLeft - stageElement.getBoundingClientRect().left;
      if (Math.abs(dx) > 1) {
        const duration = panelOpen ? postcardTiming.desktop.open : 240;
        globeAnimations.current = [globeSection.current, globeHeading.current].flatMap(node => node ? [node.animate(
          [{ transform: `translateX(${dx}px)` }, { transform: "translateX(0)" }],
          { duration, easing: postcardEase },
        )] : []);
      }
    }
    if (!next || !panelOpen || !element) return;
    pendingOpening.current = null;
    const mobile = viewport.matches;
    if (next.scroll && mobile) {
      stopScroll.current = scrollToGlobePreview(element, reduced ? 0 : next.switching ? postcardTiming.switch : postcardTiming.mobile.open);
    }
    if (reduced) { setOpening(false); return; }
    const animation = animatePostcard(element, { ...next, mobile });
    panelAnimation.current = animation;
    void animation.finished.then(() => {
      if (panelAnimation.current !== animation) return;
      panelAnimation.current = null;
      animation.cancel();
      setOpening(false);
    }).catch(() => undefined);
  }, [openingRequest, panelOpen, reduced]);

  useEffect(() => {
    const settle = () => {
      stopScroll.current?.();
      panelAnimation.current?.finish();
      globeAnimations.current.forEach(animation => animation.cancel());
    };
    let width = window.innerWidth;
    const onResize = () => {
      if (width === window.innerWidth) return;
      width = window.innerWidth;
      settle();
    };
    window.addEventListener("resize", onResize);
    const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
    motionPreference.addEventListener("change", settle);
    return () => {
      window.removeEventListener("resize", onResize);
      motionPreference.removeEventListener("change", settle);
      panelAnimation.current?.cancel();
      stopScroll.current?.();
      globeAnimations.current.forEach(animation => animation.cancel());
    };
  }, []);

  useEffect(() => {
    const visit = (event: Event) => setInBerlin((event as CustomEvent<boolean>).detail);
    window.addEventListener(TURN_TO_BERLIN, visit);
    return () => window.removeEventListener(TURN_TO_BERLIN, visit);
  }, []);
  /** On phones a city opens in a window over the globe, so the page and the walk below stay where they are. */
  const [inWindow, setInWindow] = useState(false);
  const returned = useRef<CityWindowPlace | null>(null);
  const reopened = useRef(Boolean(initialCity && !automatic));
  useEffect(() => {
    const phone = matchMedia("(max-width: 979px)");
    const possible = () => phone.matches && Boolean(live);
    const update = () => setInWindow(possible());
    update();
    // The address still names the city after a reload. The window only opens by itself for someone who comes back from one of its links.
    if (reopened.current && possible()) {
      if (leftOpen?.address === location.pathname + location.search) {
        returned.current = leftOpen;
        pageScrollRegion().scrollTop = leftOpen.page;
        setTab(leftOpen.tab);
        setSlide(leftOpen.slide);
      } else {
        setPlace(null);
        setDestinationPaused(false);
        updateListings(null);
      }
    }
    leftOpen = null;
    reopened.current = false;
    phone.addEventListener("change", update);
    return () => phone.removeEventListener("change", update);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function comeAlong() {
    dismissCityPicker();
    // The window gives the page its scroll position back first.
    window.setTimeout(() => document.getElementById("principles")?.scrollIntoView({ behavior: reduced ? "instant" : "smooth" }), 60);
  }
  const spun = useRef(false);
  const turnToBerlin = useRef(() => {});
  useEffect(() => {
    turnToBerlin.current = () => {
      spun.current = false;
      const berlin = cities.find(city => city.country === "DE" && city.name === "Berlin");
      if (!berlin || place || expansion || showDirectory || paused || reduced || globeFailed) return;
      animateView({ lat: berlin.lat, lng: berlin.lng }, 1200);
    };
  });
  useEffect(() => { if (inBerlin && globeReady) turnToBerlin.current(); }, [inBerlin, globeReady]);
  // Someone may spin it with the walk already in view. It stays theirs until they scroll on.
  useEffect(() => {
    if (dragging) spun.current = true;
    if (!inBerlin || dragging || !spun.current) return;
    const from = pageScrollRegion().scrollTop;
    const scrollOn = () => {
      if (pageScrollRegion().scrollTop - from < 60) return;
      window.removeEventListener("scroll", scrollOn, true);
      turnToBerlin.current();
    };
    window.addEventListener("scroll", scrollOn, { capture: true, passive: true });
    return () => window.removeEventListener("scroll", scrollOn, true);
  }, [inBerlin, dragging]);

  const destinationLabel = place?.label;
  useEffect(() => {
    const panel = cityPicker.current;
    if (!panelOpen || opening || closing || !panel) return;

    const desktop = matchMedia("(min-width: 980px)");
    let frame = 0;
    let cancelFit: (() => void) | undefined;
    function scheduleFit() {
      cancelAnimationFrame(frame);
      cancelFit?.();
      if (desktop.matches) frame = requestAnimationFrame(() => {
        if (desktop.matches && panel) cancelFit = fitDesktopGlobePreview(panel, reduced ? 0 : 320);
      });
    }
    const observer = new ResizeObserver(scheduleFit);
    observer.observe(panel);
    const scrollArea = panel.closest("#app-scroll");
    if (scrollArea) observer.observe(scrollArea);
    window.addEventListener("resize", scheduleFit);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", scheduleFit);
      cancelAnimationFrame(frame);
      cancelFit?.();
    };
  }, [panelOpen, opening, closing, destinationLabel, reduced]);

  function openDirectory(moveFocus = false) {
    flushSync(() => setShowDirectory(true));
    document.getElementById("globe-destination")?.focus({ preventScroll: !moveFocus });
  }

  const publishParams = new URLSearchParams();
  const postingLocation = place;
  if (postingLocation) placeToParams(postingLocation, publishParams);

  function revealDestination(destination: PlaceSuggestion, trigger?: HTMLElement, scroll = false, area?: string) {
    const anchored = startOpening(destination, trigger, scroll);
    travelTo(destination, anchored, area);
    requestAnimationFrame(() => cityPicker.current?.focus({ preventScroll: true }));
  }
  function dismissCityPicker() {
    if (closing) return;
    pendingOpening.current = null;
    stopScroll.current?.();
    const marker = markerFor(place) ?? (!place && opener.current?.isConnected ? opener.current : undefined);
    const finish = () => {
      recenterFrom.current = stage.current?.getBoundingClientRect().left ?? null;
      setClosing(false);
      setOpening(false);
      setShowDirectory(false);
      setCluster(undefined);
      if (place) travelTo(null, true);
      setDestinationPaused(false);
      requestAnimationFrame(() => {
        const target = marker?.isConnected ? marker : markerFor(place) ?? directoryButton.current;
        target?.focus({ preventScroll: true });
      });
      opener.current = null;
    };
    if (inWindow) { finish(); return; }
    const element = cityPicker.current;
    const interrupted = panelAnimation.current && element ? postcardFrame(element) : undefined;
    panelAnimation.current?.cancel();
    panelAnimation.current = null;
    const mobile = matchMedia("(max-width: 979px)").matches;
    const point = pinPosition(place);
    if (mobile && stage.current && point) {
      stopScroll.current = scrollToGlobePreview(stage.current, reduced ? 0 : postcardTiming.mobile.close, point);
    }
    if (!element || reduced) { finish(); return; }
    setClosing(true);
    const animation = animatePostcard(element, { point, closing: true, interrupted, mobile });
    panelAnimation.current = animation;
    void animation.finished.then(() => {
      if (panelAnimation.current !== animation) return;
      panelAnimation.current = null;
      finish();
    }).catch(() => undefined);
  }

  function selectCityFromPicker(index: number, fromPin = false) {
    const destination = cities[index];
    revealDestination(destination, opener.current ?? undefined, fromPin);
  }

  const heading = live || review?.inHomepage ? <h2 ref={globeHeading} tabIndex={-1} id="noticeglobe-heading" className={styles.heading}><img className={styles.lettering} src="/brand-lab/noticeglobe/heading.png" alt="The NoticeGlobe" /></h2>
        : <h1 id="noticeglobe-heading" className={styles.heading}><img className={styles.lettering} src="/brand-lab/noticeglobe/heading.png" alt="The NoticeGlobe" /></h1>;

  const panoramaPlace = loaded ? live?.panoramaPlace ?? place : place;
  const cityPanorama = panoramaPlace && live && (live.activity || !live.restricted) && (
    <Suspense fallback={<div role="status" className={styles.cityArtworkPlaceholder}>
      {de ? "Panorama wird geladen …" : "Loading panorama…"}
    </div>}>
      <CityPostcard de={de} artworkUrl={loaded ? live.artworkUrl : undefined} neutralFallback={!live.reviewOnly}
        paused={paused || live.sceneryPaused} season={live.postcardSeason} name={panoramaPlace.name} country={panoramaPlace.country} lat={panoramaPlace.lat} lng={panoramaPlace.lng} compact={!live.activity} quiet={!live.restricted && Boolean(cards && !cards.home.length && !cards.search.length)} submittedAt={live.activity?.submittedAt} lighting={live.postcardLighting} quietArtwork={live.quietArtwork} />
    </Suspense>
  );

  const cityContent = place && <>
    {cityPanorama && (live?.restricted ? (
      <div className={styles.cityArtworkFrame}>{cityPanorama}</div>
    ) : (
      <Link href={`/explore?${cityLink}`} prefetch={false}
        className={`${styles.cityArtworkFrame} ${styles.cityArtworkLink}`}
        aria-label={de ? `${place.name} entdecken` : `Explore ${place.name}`}>
        {cityPanorama}
      </Link>
    ))}
    {live?.restricted ? (
      <CommunityAccess de={de} activity={live.activity} onComeAlong={inWindow && !de && document.getElementById("principles") ? comeAlong : undefined} />
    ) : <>
      <div role="group" aria-label={de ? "Beiträge entdecken" : "Discovery categories"} className={styles.postcardTabs}>
        {(["home", "search"] as const).map(kind => <button key={kind} type="button"
          className={`btn ${activeTab === kind ? "btn-primary" : "btn-secondary"}`} aria-pressed={activeTab === kind} data-post-accent={activeTab === kind ? kind === "home" ? "offer" : "search" : undefined}
          onClick={() => { setTab(kind); setSlide(0); }}>{cityTabLabels[kind]}</button>)}
      </div>
      {surroundingScope && <div role="group" aria-label={de ? "Gebiet auswählen" : "Destination scope"} className={styles.destinationFilter}>
        {([{ value: "", label: de ? "Alle" : "All" }, { value: "city", label: place.name }, { value: "surroundings", label: de ? "Umgebung" : "Surroundings" }]).map(scope =>
          <button key={scope.value} type="button" aria-pressed={(live?.area ?? "") === scope.value}
            className="font-retro" onClick={() => {
              setSlide(0);
              updateListings(place, scope.value || undefined);
            }}>{scope.label}</button>)}
      </div>}
      <div className={styles.listingSlot}
        data-postings={hasPostings || undefined} aria-busy={Boolean(live && !loaded)}>
      {postcards.length ? (
        <div className={styles.postcardCard} data-mobile-vertical={live?.mobileVerticalOffers || undefined} aria-live="polite">
          {categories.flatMap(({ kind, postcards: categoryCards }) => categoryCards.map((card, index) => {
            const activeCategory = kind === activeTab;
            const visible = activeCategory && index === visibleSlide;
            return <div key={`${kind}-${index}`} className={styles.postcardSlide}
              data-inactive-category={!activeCategory || undefined} inert={!visible} aria-hidden={!visible || undefined}>
              <PhotoTurns value={visible ? "now" : index === (activeCategory ? visibleSlide + 1 : 0) || (activeCategory && index === visibleSlide - 1) ? "next" : "wait"}>{card}</PhotoTurns>
            </div>;
          }))}
        </div>
      ) : live && !loaded ? <span className="sr-only" role="status">{de ? "Beiträge werden geladen …" : "Loading listings…"}</span>
      : !cards ? <p role="status">{de ? "Beiträge sind gerade nicht verfügbar." : "Listings are temporarily unavailable."}</p>
      : null}
      {cards && genuineCards.length === 0 && <EmptyListingCategory de={de} city={listingScopeTitle} tab={activeTab}
        prefill={publishParams.toString()}
        preview={live?.reviewOnly} />}

      {genuineCards.length > 0 && (
        <div className={styles.postcardFooter}>
          {postcards.length > 1 && <div className={styles.postcardArrows}>
            <button type="button" aria-label={de ? "Vorheriger Beitrag" : "Previous listing"}
              disabled={slide === 0} onClick={() => setSlide(slide - 1)}><span aria-hidden="true">‹</span></button>
            <button type="button" aria-label={de ? "Nächster Beitrag" : "Next listing"}
              disabled={slide >= postcards.length - 1} onClick={() => setSlide(slide + 1)}><span aria-hidden="true">›</span></button>
          </div>}
          {!live?.restricted && <div className={styles.contextLinks}>
            <span className={`v6-link font-retro ${styles.contextLink}`} aria-hidden="true">{marketplaceLabel(activeTab === "home" ? "search" : "home")}</span>
            <Link className={`v6-link font-retro ${styles.contextLink}`} href={`/explore?${cityLink}`}>{marketplaceLabel(activeTab)}</Link>
          </div>}
        </div>
      )}
      </div>
    </>}
  </>;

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
        {(["all","home","search"] as const).map(type => <button key={type} className="btn btn-secondary" aria-pressed={filter === type} data-post-accent={filter === type && type !== "all" ? type === "home" ? "offer" : "search" : undefined} onClick={() => {setFilter(type);setCluster(undefined);setDetail(undefined);rail.current?.scrollTo({left:0});}}>{labels[type]}</button>)}
      </div>
    </div>}
    <div className={`${styles.composition} ${side && !artwork && !discovery ? styles.side : ""}`}>
      <div className={discovery ? styles.discoveryLayout : undefined} data-open={panelOpen} data-motion={opening || closing || undefined}>
      {discovery && heading}
      <section ref={globeSection} className={styles.globeSection} aria-label="NoticeGlobe">
        <div id={discovery ? "noticeglobe-map" : undefined} ref={stage} role={artwork ? undefined : "region"} className={styles.stage} data-dragging={dragging}
          aria-label={zoomable ? (de ? "Globus mit Pfeiltasten drehen, mit Plus und Minus zoomen" : "Globe. Use arrow keys to rotate, plus and minus to zoom.") : de ? "Globus mit Pfeiltasten drehen" : "Globe. Use arrow keys to rotate."} tabIndex={artwork ? undefined : 0}
          onFocus={() => setStageFocused(true)}
          onBlur={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) setStageFocused(false);
          }}
          onPointerDown={e => {
            // A new first finger. One whose pin went away never says that it left.
            if (e.isPrimary) { pointers.current.clear(); pinched.current = false; onStar.current = undefined; }
            const button = (e.target as HTMLElement).closest("button");
            const onPin = Boolean(zoomable && e.pointerType === "touch" && button?.dataset.pinCities);
            if (artwork || expansion || (button && !onPin) || (e.target as HTMLElement).closest("#noticeglobe-cluster-destinations") || (e.pointerType === "mouse" && e.button !== 0) || pointers.current.size > 1) return;
            pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY,onPin});
            // One finger on a pin is a tap. With a second one it's a pinch, wherever they are.
            if (onPin && pointers.current.size === 1) return;
            if (pointers.current.size === 1 && starNear(e)) { onStar.current = { x: e.clientX, y: e.clientY, held: true }; return; }
            if (onStar.current) onStar.current.held = false;
            cancelAnimationFrame(turn.current);
            turn.current = 0;
            if (pointers.current.size > 1) pinched.current = true;
            for (const id of pointers.current.keys()) e.currentTarget.setPointerCapture(id);
            setDragging(true);
          }} onPointerMove={movePointer} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
          // Catching the star doesn't select the globe, which would stop it from turning.
          onMouseDown={e => { if (onStar.current) e.preventDefault(); }}
          onClickCapture={e => {
            if (!pinched.current) return;
            pinched.current = false;
            if (e.detail > 0) { e.preventDefault(); e.stopPropagation(); }
          }}
          onKeyDown={e => {
            if (e.key === "Escape") {
              e.preventDefault();
              dismissCityPicker();
              return;
            }
            if (e.target !== stage.current || artwork || expansion) return;
            const key = e.key;
            if (zoomable && !e.metaKey && !e.ctrlKey && !e.altKey && ["+", "=", "-"].includes(key)) {
              e.preventDefault();
              zoomStep(key === "-" ? -1 : 1);
              return;
            }
            if (!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home"].includes(key)) return;
            e.preventDefault();
            setPaused(true);
            if (key === "Home") resetWorldwide();
            else move(key === "ArrowLeft" ? -12 : key === "ArrowRight" ? 12 : 0, key === "ArrowUp" ? 10 : key === "ArrowDown" ? -10 : 0);
          }}>
          <GlobeCanvas view={view} palette={review?.palette} sun={sun} night={night} onFailure={handleGlobeFailure} onReady={handleGlobeReady} />
          {globeReady && sun && night !== "previous" && !globeFailed && <NightLights view={view} sun={sun} baseline={night === "baseline"}
            shimmering={!rotationStopped && !artwork && !panelOpen && !showDirectory && !detail} />}
          {globeReady && atmosphere === "thread" && !closeUp && !globeFailed && <ShootingStar ref={star} view={view}
            running={inView && !artwork && !reduced && !paused && !destinationPaused && !dragging
              && !panelOpen && !detail && !cluster && !expansion && !showDirectory} />}
          {wish && <StarWish {...wish} stageWidth={stageWidth} onDone={wished} />}
          {!globeReady && !globeFailed && <p role="status" className={styles.globeUnavailable}>{de ? "Globus wird geladen …" : "Loading the globe…"}</p>}
          {globeFailed && <p role="status" className={styles.globeUnavailable}>{de ? "Der Globus ist gerade nicht verfügbar." : "The globe is temporarily unavailable."}</p>}
          {!artwork && globeReady && !globeFailed && markerGroups.map((group, at) => {
            const nameSide = nameSideOf[at];
            const names = group.indices.map(i => cities[i].name).join(", ");
            const { homes, searches } = group;
            const clustered = group.indices.length > 1;
            const label = clustered ? nearbyLabel : names;
            const selected = selectedCity !== null && group.indices.includes(selectedCity);
            const nearer = clustered && zoomable ? groupView(group.indices.map(index => cities[index]), cities, view, closest, stageWidth) : undefined;
            const markerKey = [...group.indices].sort((a,b) => a-b).join("-");
            const anchorBelow = markerGroups.some(other => other !== group &&
              Math.abs(other.x - group.x) * stageWidth < 42 && other.y < group.y &&
              (group.y - other.y) * stageWidth < 45);
            const principal = selected && selectedCity !== null ? cities[selectedCity] : cities[group.indices[0]];
            const kind = !clustered && live && "homes" in principal && "searches" in principal ? noticeGlobePinKind(Boolean(principal.homes), Boolean(principal.searches))
              : noticeGlobePinKind(homes > 0, searches > 0);
            const activityLabel = kind === "both" ? (de ? "Angebote und Gesuche" : "Home offers and searches")
              : kind === "home" ? (de ? "Wohnungsangebote" : "Home offers") : kind === "search" ? (de ? "Wohnungsgesuche" : "Home searches") : (de ? "Entdecken" : "Discover");
            return <button type="button" className={styles.globeMarker} key={markerKey} data-pin-cities={group.indices.join(" ")}
              style={{left:`${Number((group.x * 100).toFixed(4))}%`,top:`calc(${Number((group.y * 100).toFixed(4))}% - ${pixelPins && !group.dot ? pinSize / 2 : 0}px)`}}
              data-selected={selected} data-secondary={group.dot || undefined} data-destination={clustered ? undefined : principal.country + ":" + principal.name} aria-label={clustered && discovery ? `${label}: ${names}` : pixelPins && !clustered ? `${label} · ${activityLabel}` : label} aria-controls={expansion?.key === markerKey ? "noticeglobe-cluster-destinations" : discovery && !clustered && panelOpen ? "globe-discovery-panel" : undefined}
              aria-pressed={clustered ? undefined : selected}
              aria-expanded={clustered && discovery && !nearer ? expansion?.key === markerKey : undefined}
              aria-haspopup={clustered && discovery && !nearer ? "listbox" : undefined}
              onPointerEnter={() => { if (!clustered) expect(group.indices[0]); }}
              onMouseEnter={() => setMarkerInfo(markerKey)} onMouseLeave={event => { if (!event.currentTarget.matches(":focus-visible")) setMarkerInfo(null); }}
              onFocus={() => setMarkerInfo(markerKey)} onBlur={() => setMarkerInfo(null)}
              onClick={event => {
                if (!discovery) { show(group.items, group.indices, event.currentTarget); return; }
                opener.current = event.currentTarget;
                if (!clustered) { selectCityFromPicker(group.indices[0], true); return; }
                const destinations = group.indices.map(index => cities[index]).sort((a,b) => a.name.localeCompare(b.name) || a.country.localeCompare(b.country));
                if (nearer) {
                  const byKeyboard = event.detail === 0, [first] = destinations;
                  setExpansion(undefined);
                  setMarkerInfo(null);
                  setShowDirectory(false);
                  animateView(nearer, 520, () => { if (byKeyboard) markerFor(first)?.focus({ preventScroll: true }); });
                  return;
                }
                if (expansion?.key === markerKey) { setExpansion(undefined); return; }
                cancelAnimationFrame(turn.current);
                turn.current = 0;
                setShowDirectory(false);
                setMarkerInfo(null);
                setExpansion({
                  key: markerKey, x: group.x, y: group.y - (group.dot ? 0 : pinSize / 2 / stageWidth),
                  trigger: event.currentTarget, destinations,
                });
              }}>
              {nameSide && <span aria-hidden="true" className={styles.pinName} data-side={nameSide}>{names}</span>}
              {discovery && !expansion && !nameSide && markerInfo === markerKey && <PinLabel names={group.indices.map(i => cities[i].name)} de={de}
                x={group.x * stageWidth} stageWidth={stageWidth} below={group.y < .15 || anchorBelow} />}
              {group.dot ? <span className={styles.microCluster} data-cluster={clustered}>
                {clustered && <MicroPin />}<MicroPin />
              </span> : pixelPins ? <span data-pin-visual className={styles.pinStack} data-cluster={clustered}>
                {clustered && !selected && <PixelPin kind={kind === "both" ? "home" : kind} size={pinSize} />}
                <PixelPin kind={clustered && !selected && kind === "both" ? "search" : kind} size={pinSize} />
              </span> : <>
                {homes > 0 && <MarkerArt kind="home" size={22} />}
                {searches > 0 && <MarkerArt kind="search" size={22} />}
                {clustered && <span className={styles.clusterCue} aria-hidden="true" />}
              </>}
            </button>;
          })}
          {expansion && <ClusterMenu id="noticeglobe-cluster-destinations" stage={stage} stageWidth={stageWidth} anchor={expansion} label={nearbyLabel}
            options={expansion.destinations.map(destination => destination.name + (expansion.destinations.some(other => other !== destination && other.name === destination.name)
              ? `, ${countryName(destination.country, de ? "de" : "en")}` : ""))}
            onClose={closeExpansion}
            onSelect={index => {
              opener.current = expansion.trigger;
              revealDestination(expansion.destinations[index], expansion.trigger, true);
            }} />}
        </div>
        {!artwork && <>
          {live?.restricted && !de && !place && <p className={styles.hint}>Give me a spin and pick a place.</p>}
          {discovery ? <div className={styles.discoveryTools}>
            <div className={styles.globeBar}>
              <ReviewControl icon={rotationStopped ? "play" : "pause"}
                label={rotationStopped ? (de ? "Globus weiterdrehen" : "Resume globe") : (de ? "Globus anhalten" : "Pause globe")}
                disabled={reduced || globeFailed} pressed={paused || destinationPaused}
                onClick={() => {
                  setDestinationPaused(false);
                  setInBerlin(false);
                  setPaused(!rotationStopped);
                  // Only the whole globe turns by itself.
                  if (closeUp) animateView({ lat: view.lat, lng: view.lng }, 370);
                }} />
              {showDirectory ? <div className={styles.barField} onKeyDown={event => {
                if (event.key === "Escape" && !(event.target as HTMLElement).getAttribute("aria-expanded")?.includes("true")) {
                  flushSync(() => setShowDirectory(false));
                  directoryButton.current?.focus({ preventScroll: true });
                }
              }} onBlur={event => {
                // Left empty, it turns back into the button.
                if (event.target instanceof HTMLInputElement && !event.target.value) setShowDirectory(false);
              }}>
                <ReviewIcon name="search" />
                <label className="sr-only" htmlFor="globe-destination">{browseLabel}</label>
                <PlaceInput id="globe-destination" place={null} inlineSuggestions localPlaces={cities} inputClassName=""
                  placeholder={de ? "Stadt eingeben" : "Type a city"} onChange={destination => { if (destination) revealDestination(destination, undefined, true); }} />
              </div> : <button type="button" ref={directoryButton} className={styles.destinationToggle} onClick={event => {
                opener.current = event.currentTarget;
                openDirectory();
              }}><ReviewIcon name="search" />{browseLabel}</button>}
              {/* A tap on a shared pin leads closer. This is the way back. */}
              {zoomable && closeUp && !globeFailed && <ReviewControl icon="minus" label={de ? "Ganzen Globus zeigen" : "Show the whole globe"}
                onClick={() => { setExpansion(undefined); setMarkerInfo(null); animateView({ lat: view.lat, lng: view.lng }, 370); directoryButton.current?.focus({ preventScroll: true }); }} />}
            </div>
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
          {!discovery && showDirectory && <ul className={styles.directory}>{cities.map((place,index) => <li key={place.label}><button className="v6-link action-text min-h-11" onClick={() => chooseCity(index)}>{place.name}</button></li>)}</ul>}
        </>}
        {discovery && !live?.restricted && <NoticeGlobeMarketplace de={de} />}
      </section>

      {panelOpen && place && inWindow && <CityWindow title={`${destinationTitle}, ${countryName(place.country)}`} from={windowOrigin.current}
        still={reduced || Boolean(returned.current)} scroll={returned.current?.scroll} de={de} onClose={dismissCityPicker}
        onLeave={scroll => { leftOpen = { address: location.pathname + location.search, tab, slide, scroll, page: pageScrollRegion().scrollTop }; }}>
        <div className={styles.postcardBody} data-compact-scene={live && !live.activity ? "true" : undefined}>{cityContent}</div>
      </CityWindow>}
      {panelOpen && place && !inWindow && <section id="globe-discovery-panel" ref={cityPicker} tabIndex={-1}
        className={`${styles.postcardWindow} ${live ? styles.besideGlobe : ""}`} data-transitioning={opening || closing || undefined} aria-labelledby="globe-postcard-title"
        onKeyDown={e => { if (e.key === "Escape") { e.preventDefault(); dismissCityPicker(); } }}>
        <WindowTitleBar label={<h3 id="globe-postcard-title" className="font-retro">{place.label.split(",").length > 2 ? place.label : `${destinationTitle}, ${countryName(place.country)}`}</h3>}
          action={<button type="button" className="btn btn-secondary" aria-label={de ? "Fenster schließen" : "Close discovery"} onClick={dismissCityPicker}>×</button>} />
        <div className={styles.postcardBody} data-compact-scene={live && !live.activity ? "true" : undefined}>
          {cityContent}
        </div>
      </section>}
      </div>
      {discovery ? <div className={styles.activity}>
        {live?.unavailable && <p className="text-center text-sm" role="status">{de ? "Orte sind gerade nicht verfügbar." : "City activity is temporarily unavailable."}</p>}
        {review?.state === "empty" &&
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
    <nav className={styles.marketplaceLinks} aria-label={de ? "Entdecken" : "Explore homes and searches"}>
      <AllPlacesLink className="btn btn-primary" href={de ? "/explore?tab=homes&lang=de" : "/explore?tab=homes"}>{de ? "Alle Angebote ansehen ›" : "See all homes ›"}</AllPlacesLink>
      <AllPlacesLink className="btn btn-primary" href={de ? "/explore?tab=people&lang=de" : "/explore?tab=people"}>{de ? "Alle Gesuche ansehen ›" : "See all searches ›"}</AllPlacesLink>
    </nav>
  );
}

function EmptyListingCategory({ de, city, tab, prefill, preview }: {
  de: boolean; city: string; tab: "home" | "search"; prefill: string; preview?: boolean;
}) {
  const { title, message, actions } = emptyNoticeGlobeCopy(de, city, tab, false);
  return <div className={styles.emptyPostcard} aria-live="polite">
    <h4>{title}</h4>
    <p>{message}</p>
    <div className={styles.emptyPostcardActions}>
      {actions.map(({ kind, label }) => preview
        ? <span key={kind} className="btn btn-secondary">{label}</span>
        : <PublishingQuickStart key={kind} kind={kind} locale={de ? "de" : "en"} prefill={prefill} className="btn btn-primary">{label}</PublishingQuickStart>)}
    </div>
  </div>;
}

type CityWindowPlace = { address: string; tab: "home" | "search" | null; slide: number; scroll: number; page: number };
/** The city window that someone left through one of its links. */
let leftOpen: CityWindowPlace | null = null;

function CityWindow({ title, from, still, scroll = 0, de, onClose, onLeave, children }: {
  title: string; from?: ScreenPoint; still: boolean; scroll?: number; de: boolean; onClose: () => void; onLeave: (scroll: number) => void; children: ReactNode;
}) {
  const content = useRef<HTMLDivElement>(null);
  const start = useRef({ from, still, scroll });
  const following = useRef(false);
  const body = () => content.current?.closest("[data-dialog-body]");
  useEffect(() => {
    body()?.scrollTo({ top: start.current.scroll, behavior: "instant" });
    const dialog = content.current?.closest("dialog");
    if (!dialog || start.current.still) return;
    const animation = animatePostcard(dialog, { point: start.current.from });
    void animation.finished.then(() => animation.cancel()).catch(() => undefined);
    return () => animation.cancel();
  }, []);

  function follow(event: ReactMouseEvent<HTMLElement>) {
    const link = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
    if (!link || following.current || link.target || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    event.stopPropagation();
    onLeave(body()?.scrollTop ?? 0);
    followLink(() => {
      following.current = true;
      link.click();
      following.current = false;
    });
  }
  return <RetroDialog title={title} lockScroll softBackdrop onClose={onClose} closeLabel={de ? "Fenster schließen" : "Close discovery"} bodyClassName="p-0">
    <div ref={content} data-city-window className={styles.cityWindow} onClickCapture={follow}>{children}</div>
  </RetroDialog>;
}

function CommunityAccess({ de, activity, onComeAlong }: { de: boolean; activity?: CityActivity; onComeAlong?: () => void }) {
  const application = activity?.application;
  return <div className={styles.communityActivity}>
    {!application?.message && !application?.heading && <div className={styles.visitorInvitation}>
      <p className="display">{de ? "SimbaCasa ist eine ausgewählte Gemeinschaft." : "SimbaCasa is a curated community."}</p>
      <p className="font-retro">
        {de ? "Kennst du jemanden aus der Community? Bitte um eine Einladung." : "Know someone in the community? Ask them to invite you."}
      </p>
    </div>}
    {application && <div className={styles.communityAction}>
      {application.heading && <h4 className="display">{application.heading}</h4>}
      {application.message && <p>{application.message}</p>}
      <div className={onComeAlong && styles.windowActions}>
        <AllPlacesLink prefetch={false} href={application.href} className="btn btn-primary">{application.label}</AllPlacesLink>
        {onComeAlong && <button type="button" onClick={onComeAlong} className="btn btn-primary">Come along <span aria-hidden="true" className={styles.down}>↓</span></button>}
      </div>
    </div>}
  </div>;
}

function ReviewControl({ icon, label, onClick, pressed, disabled }: {
  icon: "play" | "pause" | "minus"; label: string;
  onClick: () => void; pressed?: boolean; disabled?: boolean;
}) {
  return <button type="button" className={styles.rotationButton} aria-label={label} title={label}
    aria-pressed={pressed} disabled={disabled} onClick={onClick}><ReviewIcon name={icon} /></button>;
}


function MicroPin() {
  return <img data-pin-visual className={styles.microPin} src="/brand-lab/noticeglobe/pin-micro.png" width={10} height={13} alt="" aria-hidden="true" />;
}

function PixelPin({ kind, size }: { kind: "home" | "search" | "both" | "featured"; size: number }) {
  return <img aria-hidden="true" alt="" width={22} height={26} style={{ height: size, width: "auto" }}
    className={styles.markerArt} src={`/brand-lab/noticeglobe/pin-${kind}.png${kind === "home" ? "" : "?v=approved-mane"}`} />;
}

function MarkerArt({ kind, size }: { kind: "home" | "search"; size: number }) {
  return <img aria-hidden="true" alt="" width={size} height={size} className={styles.markerArt}
    src={`/brand-lab/noticeglobe/marker-${kind === "home" ? "house" : "lion"}.png`} />;
}
