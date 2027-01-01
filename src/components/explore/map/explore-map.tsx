"use client";

import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal, flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { PixelIcon } from "@/components/brand/v2/analog";
import { resultCount } from "../result-count";
import { useExploreNavigate } from "../updates";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { sphericalDistanceM } from "@/lib/search-distance";
import { Notification } from "@/components/v6/notification";
import { keepFree, mapLabels, mapPins, type MapSpot } from "@/lib/explore-map";
import { circle, districts, mapStyle } from "./map-style";
import { arrivedFrom, cityLimit, endCrossing, leaveForGlobe, loadMap, showWhole, zoomOutToGlobe } from "./crossing";
import crossing from "./crossing.module.css";
import styles from "./explore-map.module.css";

export type MapPost = {
  id: number;
  spots: MapSpot[];
  /** What screen readers hear for the pin: the home's title or the person's name. */
  title: string;
  /** Homes: the price below the photo. */
  price?: string;
  photo?: string | null;
  card: ReactNode;
};
type Place = { name: string; country: string; lat: number; lng: number };
/** `from` is the post whose card was opened first. The others follow by distance. */
/** How far the shown area reaches around a home: a street, or the middle of its neighbourhood. */
const areaM = (kind: string) => kind === "street" ? 500 : 900;

type Chosen = { area: string | null; post: number | null; from?: number | null; back?: View | null };
/** What the map showed before a card was opened. Gone as soon as someone moves the map themselves. */
type View = { center: [number, number]; zoom: number; area: string | null };

/** From here on every post has its own pin. */
const closeUp = 12.55;
/** Below this the city itself is a single label. */
const farOut = 9.75;
const size = { width: 94, height: 84 };
/** Seen from further away they are smaller, with the neighbourhood's name below. */
const small = { width: 82, height: 94 };
/** Where someone left the map, so that coming back from a post shows the same piece of it. */
const left = new Map<string, Chosen & { center: [number, number]; zoom: number }>();

/** From here on the card stands beside the map instead of on it. */
const isWide = () => matchMedia("(min-width: 1024px)").matches;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function around(points: { lat: number; lng: number }[]): [[number, number], [number, number]] {
  const lats = points.map(point => point.lat), lngs = points.map(point => point.lng);
  return [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]];
}
/** The photo on a pin. */
const pictureOf = (pin?: Element | null) => (pin?.querySelector("img:not([class])") ?? pin?.firstElementChild)?.getBoundingClientRect() ?? null;

export function ExploreMap({ kind, posts, place, scope, count, wide, globe, de }: {
  kind: "homes" | "people";
  posts: MapPost[];
  place: Place;
  /** The neighbourhoods, distance or surroundings picked. Another choice moves the map. */
  scope: string;
  /** How many posts were found, in words. */
  count: string;
  /** The towns around the city are on the map too. */
  wide: boolean;
  /** Where zooming out leads in the end: the same filters, all over the world. */
  globe: string;
  de: boolean;
}) {
  const navigate = useExploreNavigate();
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  /** Someone picked this city on the globe, which stays in front until the map is there. */
  const [fromGlobe] = useState(() => arrivedFrom("map"));
  const [leaving, setLeaving] = useState(false);
  const curtain = useRef<HTMLDivElement>(null);
  const cards = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [failed, setFailed] = useState<"map" | "tiles" | null>(null);
  const [zoom, setZoom] = useState(10);
  /** Where the whole city just fits. Further out its neighbourhoods would push each other out of town. */
  const [opening, setOpening] = useState(farOut);
  const [chosen, setChosen] = useState<Chosen>({ area: null, post: null });
  const sheet = useRef<HTMLElement>(null);
  /** Only a swipe chooses another pin, not cards that move because of one. */
  const swiping = useRef(false);

  const placed = useMemo(() => posts.flatMap(post => post.spots.map(spot => ({ id: post.id, spot }))), [posts]);
  const byId = useMemo(() => new Map(posts.map(post => [post.id, post])), [posts]);
  const areas = new Set(placed.map(({ spot }) => spot.name)).size;
  /** Home seekers share one pin per town at every zoom. */
  const near = kind === "homes" && (zoom >= closeUp || areas < 2);
  const far = placed.some(({ spot }) => spot.outside) ? zoom < farOut : zoom < Math.min(10, opening - .3);
  const labels = useMemo(() => near || !map ? [] : mapLabels(far ? placed.map(({ id, spot }) => ({ id, spot: spot.outside ? spot : { ...place, kind: "town" as const } }))
    : placed, zoom, { height: 56, room: 24 }, kind === "homes" ? small : undefined), [near, map, far, placed, place, zoom, kind]);
  const pins = useMemo(() => near ? mapPins(placed, zoom, size) : [], [near, placed, zoom]);

  const inArea = (post: MapPost, area: string | null) => area === null || post.spots.some(spot => spot.name === area);
  // Filters can take the chosen neighbourhood or post away.
  const area = chosen.area !== null && posts.some(post => inArea(post, chosen.area)) ? chosen.area : null;
  /** The cards: the first one opened, then the nearest ones, so that nobody gets stuck in a neighbourhood with a single home. */
  const shown = useMemo(() => {
    const first = byId.get(chosen.from ?? -1);
    if (!first) return posts;
    const away = (post: MapPost) => post === first ? -1 : !first.spots.length ? post.spots.length
      : Math.min(...post.spots.flatMap(spot => first.spots.map(other => sphericalDistanceM(spot, other))));
    return posts.map(post => ({ post, distance: away(post) })).sort((a, b) => a.distance - b.distance || 0).map(({ post }) => post);
  }, [posts, byId, chosen.from]);
  const active = shown.find(post => post.id === chosen.post) ?? null;
  const lit = active?.id;
  /** The open post leaves its pile or row, so that its pin stands where it belongs. At the very same point the pin stands for all. */
  const standing = useMemo(() => keepFree(pins.flatMap(pin => {
    const own = pin.posts.find(({ id }) => id === lit);
    if (!own) return [pin];
    const others = pin.posts.filter(({ id }) => id !== lit);
    const open = { ...pin, lat: own.spot.lat, lng: own.spot.lng, dx: 0, dy: -18 };
    return others.some(({ spot }) => spot.lat !== own.spot.lat || spot.lng !== own.spot.lng)
      ? [{ ...pin, posts: others }, { ...open, key: `${pin.key}-open`, posts: [own] }] : [open];
  }), lit, zoom, size), [pins, lit, zoom]);

  /** What stands furthest west and east reaches over its point by half a row of photos. */
  const sides = useMemo(() => {
    const row = (way: 1 | -1) => {
      const outer = placed.reduce<(typeof placed)[number] | null>((most, one) => !most || (one.spot.lng - most.spot.lng) * way > 0 ? one : most, null);
      if (kind === "people") return 0;
      const beside = outer && areas > 1 ? placed.filter(({ spot }) => spot.name === outer.spot.name).length : 1;
      return beside > 3 ? 0 : beside * (small.width + 4) / 2 + 6;
    };
    return { left: Math.max(76, row(-1)), right: Math.max(80, row(1)) };
  }, [placed, areas, kind]);
  /** Room for the labels and buttons, and on phones for the cards once they are up. On computers the card stands beside the map. */
  const padding = useCallback((withCards: boolean) => {
    const phone = !isWide();
    const bottom = withCards && phone ? (cards.current?.parentElement?.offsetHeight ?? 0) + 44 : 48;
    const room = (box.current?.offsetHeight ?? 600) - bottom;
    return { top: room < 240 ? 48 : 76, ...sides, bottom };
  }, [sides]);
  const fit = useCallback((target: MapLibreMap, points: { lat: number; lng: number }[], maxZoom: number, withCards: boolean, duration = 700) => {
    target.fitBounds(around(points),
      { padding: padding(withCards), maxZoom, duration: calm() ? 0 : duration });
  }, [padding]);

  useEffect(() => {
    let cancelled = false;
    let instance: MapLibreMap | undefined;
    let observer: ResizeObserver | undefined;
    (async () => {
      const maplibre = await loadMap();
      if (cancelled || !box.current) return;
      instance = new maplibre.Map({
        container: box.current, style: mapStyle, center: [place.lng, place.lat], zoom: 10, minZoom: cityLimit, maxZoom: 15.5,
        attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false,
      });
      instance.touchZoomRotate.disableRotation();
      instance.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
      instance.on("error", ({ error }) => { if (/fetch|load|network|style/i.test(error?.message ?? "")) setFailed("tiles"); });
      // The credits start folded up, so they don't cover pins on phones.
      instance.once("idle", () => box.current?.querySelector(".maplibregl-compact-show")?.classList.remove("maplibregl-compact-show"));
      instance.once("idle", () => { if (instance?.isStyleLoaded()) setFailed(null); });
      instance.on("zoom", () => setZoom(Math.round(instance!.getZoom() * 8) / 8));
      // The canvas is often laid out after the map was made.
      observer = new ResizeObserver(() => instance?.resize());
      observer.observe(box.current);
      setMap(instance);
    })().catch(() => { if (!cancelled) setFailed("map"); });
    return () => { cancelled = true; observer?.disconnect(); instance?.remove(); setMap(null); };
    // The map stays while filters change. Another place moves it below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Another place, or its surroundings: show all of it.
  const placeKey = `${place.name},${place.lat},${place.lng},${scope}`;
  const framed = useRef("");
  useEffect(() => {
    if (!map || framed.current === placeKey) return;
    const first = !framed.current;
    framed.current = placeKey;
    const points = placed.length ? placed.map(({ spot }) => spot) : [place];
    const closest = kind === "people" ? 11 : placed.length > 1 ? 12.5 : 11.5;
    const whole = map.cameraForBounds(around(points), { padding: padding(false), maxZoom: closest });
    // Surroundings or a region can need more room than a city.
    map.setMinZoom(Math.min(cityLimit, whole?.zoom ?? cityLimit));
    map.setMaxZoom(kind === "people" ? 12 : 15.5);
    setOpening(whole?.zoom ?? farOut);
    const before = first && !fromGlobe ? left.get(location.search) : undefined;
    if (before) {
      map.jumpTo({ center: before.center, zoom: before.zoom });
      setChosen({ area: before.area, post: before.post, from: before.from, back: before.back });
      return;
    }
    setChosen({ area: null, post: null });
    showWhole(frame.current);
    // The first time it only comes a little closer, so that no map has to load on the way.
    if (first && whole?.zoom !== undefined) map.jumpTo({ center: whole.center, zoom: whole.zoom - (calm() ? 0 : .4) });
    fit(map, points, closest, false, first ? 800 : 900);
  }, [map, placeKey, placed, place, fit, padding, fromGlobe, kind]);
  useEffect(() => {
    if (!map) return;
    const keep = () => { const { lng, lat } = map.getCenter(); left.set(location.search, { ...chosen, center: [lng, lat], zoom: map.getZoom() }); };
    keep();
    map.on("moveend", keep);
    return () => { map.off("moveend", keep); };
  }, [map, chosen]);

  // The globe keeps coming closer until the map behind it is drawn, then it clears.
  useLayoutEffect(() => {
    endCrossing();
    const front = curtain.current;
    if (!fromGlobe || !front) return;
    const { picture, box: was } = fromGlobe;
    const now = front.getBoundingClientRect();
    Object.assign(picture.style, { left: `${was.left - now.left}px`, top: `${was.top - now.top}px`, width: `${was.width}px`, height: `${was.height}px` });
    front.replaceChildren(picture);
    const middle = `${now.left + now.width / 2 - was.left - was.width / 2}px ${now.top + now.height / 2 - was.top - was.height / 2}px`;
    picture.animate([{ translate: "0 0", scale: 1 }, { translate: middle, scale: 5 }], { duration: 2400, easing: "cubic-bezier(.2, .4, .6, 1)", fill: "forwards" });
  }, [fromGlobe]);
  useEffect(() => {
    const front = curtain.current;
    if (!fromGlobe || !front || (!map && !failed)) return;
    const clear = () => { void front.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: "ease-in", fill: "forwards" }).finished.then(() => { front.hidden = true; }, () => undefined); };
    if (!map || failed) { clear(); return; }
    const drawn = () => { if (map.getSource("map") && map.isSourceLoaded("map") && map.areTilesLoaded()) { map.off("render", drawn); clearTimeout(latest); clear(); } };
    // A slow connection still gets its pins.
    const latest = setTimeout(() => { map.off("render", drawn); clear(); }, 2500);
    map.on("render", drawn);
    return () => { map.off("render", drawn); clearTimeout(latest); };
  }, [map, failed, fromGlobe]);

  useEffect(() => {
    if (!map) return;
    let gone = false;
    // The globe is ready by the time someone gets that far out.
    const expect = () => { if (map.getZoom() < map.getMinZoom() + 1.5) { map.off("zoomend", expect); router.prefetch(globe, { kind: "full" }); } };
    map.on("zoomend", expect);
    const stop = zoomOutToGlobe(map, de ? { out: "Herauszoomen", globe: "Zum Globus" } : { out: "Zoom out", globe: "Zoom out to the globe" }, () => {
      if (gone) return;
      gone = true;
      const { lat, lng } = map.getCenter();
      leaveForGlobe({ lat, lng });
      setLeaving(true);
      navigate(globe);
    });
    return () => { map.off("zoomend", expect); stop(); };
  }, [map, globe, de, navigate, router]);

  // Pins are ordinary buttons on top of the map. They follow it without React.
  useLayoutEffect(() => {
    if (!map) return;
    const follow = () => {
      const { clientWidth: width, clientHeight: height } = map.getContainer();
      const middle = layer.current?.querySelector<HTMLElement>("[data-around]");
      const open = middle && map.project([Number(middle.dataset.lng), Number(middle.dataset.lat)]);
      const reach = middle ? Number(middle.dataset.around) * 2 ** map.getZoom() / (78271.5 * Math.cos(Number(middle.dataset.lat) * Math.PI / 180)) : 0;
      for (const pin of layer.current?.children ?? []) {
        if (!(pin instanceof HTMLElement)) continue;
        const point = map.project([Number(pin.dataset.lng), Number(pin.dataset.lat)]);
        const [x, y] = [point.x + Number(pin.dataset.dx), point.y + Number(pin.dataset.dy)];
        pin.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
        // Half a photo is about 46 by 38 px.
        if (pin !== middle) pin.toggleAttribute("data-under", Boolean(open) && Math.hypot(Math.max(0, Math.abs(x - open!.x) - 46), Math.max(0, Math.abs(y - open!.y) - 38)) < reach);
        // Past the edge a pin is cut off, but it must not catch taps on the buttons around the map either.
        const past = Math.max(-x, x - width, -y, y - height);
        pin.style.pointerEvents = past > 0 ? "none" : "";
        pin.style.visibility = past > 90 ? "hidden" : "";
      }
    };
    follow();
    map.on("move", follow);
    map.on("resize", follow);
    return () => { map.off("move", follow); map.off("resize", follow); };
  }, [map, labels, standing, lit]);

  // The small picture on the map grows into the card's, and shrinks back to its place.
  const grown = useRef<number | null>(null);
  const tapped = useRef<{ box: DOMRect; photo?: string } | null>(null);
  useLayoutEffect(() => {
    const before = grown.current;
    const from = tapped.current;
    tapped.current = null;
    grown.current = lit ?? null;
    const box = sheet.current;
    const id = lit ?? before;
    if (!box || id === null || (lit !== undefined && before !== null)) return;
    if (lit !== undefined) showCard(lit, false);
    const frame = cards.current?.querySelector(`[data-post="${id}"] article > :first-child`);
    const picture = frame?.getBoundingClientRect();
    // The big photo may still be loading. Until then the small one stands in for it.
    const photo = frame?.querySelector("img");
    if (from?.photo && photo && !photo.complete) photo.parentElement!.style.background = `url("${from.photo}") center / cover`;
    const small = from?.box ?? (lit === undefined ? pictureOf(layer.current?.querySelector(`[data-posts~="${id}"]`)) : null);
    // Beside the map there's nothing to shrink back from: the map takes the room again at once.
    if (calm() || !picture || (lit === undefined && isWide())) return;
    box.getAnimations().forEach(animation => animation.cancel());
    const whole = box.getBoundingClientRect();
    const scale = small ? small.width / picture.width : 1;
    const start = small ? {
      transform: `translate(${small.left - whole.left - scale * (picture.left - whole.left)}px, ${small.top - whole.top - scale * (picture.top - whole.top)}px) scale(${scale})`,
      clipPath: `inset(${picture.top - whole.top}px ${whole.right - picture.right}px ${whole.bottom - picture.bottom}px ${picture.left - whole.left}px)`,
    } : { transform: "translateY(24px)", clipPath: "inset(-16px)", opacity: 0 };
    const end = { transform: "none", clipPath: "inset(-16px)", opacity: 1 };
    const shown = { visibility: "visible", transformOrigin: "0 0" };
    box.animate((lit === undefined ? [end, { opacity: 1, ...start }] : [{ opacity: 1, ...start }, end]).map(frame => ({ ...shown, ...frame })),
      { duration: lit === undefined ? 240 : 340, easing: "cubic-bezier(.3, .7, .2, 1)" });
  }, [lit]);

  // Our own label names the city already, and the title bar the part of town an open card's pin stands in.
  const named = active?.spots.map(spot => spot.name).join("|") ?? "";
  useEffect(() => {
    if (!map) return;
    const without = (names: string[]) => ["name", "name:en", "name:latin"].map((key): ExpressionSpecification =>
      ["!", ["in", ["coalesce", ["get", key], ""], ["literal", names]]]);
    const hide = () => {
      if (!map.getLayer("cities")) return;
      map.setFilter("cities", ["all", ["==", ["get", "class"], "city"], ...without([place.name])]);
      map.setFilter("districts", ["all", districts, ...(named ? without(named.split("|")) : [])]);
    };
    if (map.getLayer("cities")) hide();
    else { map.once("styledata", hide); return () => { map.off("styledata", hide); }; }
  }, [map, place.name, named]);

  // Where the chosen home or search is: 500 m around a street, otherwise the neighbourhood.
  useEffect(() => {
    if (!map) return;
    const draw = () => (map.getSource("around") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection",
      features: (active?.spots ?? []).filter(spot => spot.kind !== "town").map(spot => ({ type: "Feature", properties: {},
        geometry: { type: "Polygon", coordinates: [circle(spot, areaM(spot.kind))] } })) });
    if (map.getSource("around")) draw();
    else { map.once("styledata", draw); return () => { map.off("styledata", draw); }; }
  }, [map, active]);

  useEffect(() => {
    if (!map) return;
    // A tap beside the pins. The map hears taps on the pins too.
    const clear = ({ originalEvent }: { originalEvent: MouseEvent }) => {
      if (!(originalEvent.target as Element).closest("button")) tapBeside();
    };
    // On phones the card makes room as soon as a finger moves the map. Moves the map makes by itself have no event.
    const makeRoom = ({ originalEvent }: { originalEvent?: unknown }) => {
      if (originalEvent) setChosen(now => now.post === null ? now : { ...now, post: isWide() ? now.post : null, back: null });
    };
    // Out of the neighbourhood again, so it is no longer the one chosen.
    const leave = () => { if (map.getZoom() < closeUp) setChosen(now => now.area !== null && now.post === null ? { ...now, area: null } : now); };
    map.on("zoomend", leave);
    map.on("click", clear);
    map.on("dragstart", makeRoom);
    map.on("zoomstart", makeRoom);
    return () => { map.off("zoomend", leave); map.off("click", clear); map.off("dragstart", makeRoom); map.off("zoomstart", makeRoom); };
  }, [map]);

  /** The title bar already says where this home is. */
  const placeNamed = ({ spots: [spot] }: MapPost) => kind === "homes" && spot && !spot.outside && spot.kind !== "town" && spot.name !== place.name;
  function showCard(id: number, smooth = true) {
    const list = cards.current;
    const card = list?.querySelector(`[data-post="${id}"]`);
    if (!list || !(card instanceof HTMLElement)) return;
    swiping.current = false;
    list.scrollTo({ left: card.offsetLeft - parseFloat(getComputedStyle(list).paddingLeft), behavior: smooth && !calm() ? "smooth" : "instant" });
  }
  /** On computers the map gets narrower for a card, so its new size has to be there before it moves. */
  function choose(next: Chosen) {
    const seen = map && { center: map.getCenter().toArray(), zoom: map.getZoom(), area };
    flushSync(() => setChosen({ ...next, back: next.post === null ? null : active ? chosen.back : seen }));
    map?.resize();
    // The card lies at the map's lower end, which can be below the screen.
    if (next.post !== null) showWhole(frame.current);
  }
  /** Back to the piece of map from before the card, unless someone moved on by hand. */
  function closeCard() {
    const { back } = chosen;
    flushSync(() => setChosen({ ...chosen, area: back ? back.area : area, post: null, back: null }));
    map?.resize();
    if (back) map?.easeTo({ center: back.center, zoom: back.zoom, duration: calm() ? 0 : 600 });
  }
  const tapBeside = useEffectEvent(() => { if (active) closeCard(); else setChosen({ ...chosen, area: null, post: null }); });
  function choosePost(id: number, next: Partial<Chosen> = {}, scroll = true) {
    const spots = byId.get(id)?.spots ?? [];
    choose({ area: area === null || spots.some(spot => spot.name === area) ? area : spots[0]?.name ?? null,
      ...next, post: id, from: active ? chosen.from : id });
    if (map && spots.length) {
      const point = map.project([spots[0].lng, spots[0].lat]);
      const room = padding(true);
      const { clientWidth, clientHeight } = map.getContainer();
      // While the map still moves to the last one, nothing stays where it is now.
      const visible = !map.isMoving() && point.x > room.left && point.x < clientWidth - room.right && point.y > room.top && point.y < clientHeight - room.bottom;
      if (!visible || (kind === "homes" && !near)) fit(map, spots, kind === "people" ? map.getZoom() : Math.max(map.getZoom(), 12.6), true, 600);
    }
    if (scroll && active) requestAnimationFrame(() => showCard(id));
  }
  /** Closer to a neighbourhood. Its card only comes up by itself when there's nothing else to tap. */
  function chooseArea(name: string | null) {
    const inside = posts.filter(post => inArea(post, name));
    const post = name !== null && inside.length === 1 ? inside[0]?.id ?? null : null;
    choose({ area: name, post, from: post });
    if (!map) return;
    const spots = placed.filter(({ spot }) => name === null || spot.name === name).map(({ spot }) => spot);
    if (spots.length) fit(map, spots, name === null ? 12.5 : 13.2, post !== null);
  }
  function openCity() {
    setChosen({ area: null, post: null });
    const inside = placed.filter(({ spot }) => !spot.outside).map(({ spot }) => spot);
    if (map) fit(map, inside.length ? inside : [place], 12.5, false);
  }
  /** The picture a card grows from. */
  function remember(pin: Element) {
    const box = pictureOf(pin);
    tapped.current = box && { box, photo: pin.querySelector<HTMLImageElement>("img:not([class])")?.src };
  }
  /** The open post's own pin: back down to its card, or close it. */
  function tapOpen() { if (!showWhole(frame.current)) closeCard(); }
  function openTown(ids: number[]) {
    if (lit !== undefined && ids.includes(lit)) tapOpen();
    else choosePost(ids[0]);
  }
  /** Several posts on a pile: closer, or one after the other when they can't come apart. */
  function openPile(ids: number[], spots: MapSpot[], pin: Element) {
    if (ids.length === 1 && ids[0] === lit) { tapOpen(); return; }
    remember(pin);
    if (ids.length === 1) { choosePost(ids[0]); return; }
    const together = spots.every(spot => spot.lat === spots[0].lat && spot.lng === spots[0].lng);
    if (!together && map && map.getZoom() < 14.5) fit(map, spots, 15, active !== null || area !== null);
    else choosePost(ids[(ids.indexOf(active?.id ?? -1) + 1) % ids.length], together ? { area: spots[0].name } : {});
  }

  const index = Math.max(0, shown.findIndex(post => post.id === active?.id));
  const step = (by: number) => choosePost(shown[index + by].id);

  // Phones: after a swipe, the card in the middle is the one on the map.
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);
  function swiped() {
    clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      const list = cards.current;
      if (!list || !swiping.current || grown.current === null || list.scrollWidth <= list.clientWidth) return;
      const middle = list.scrollLeft + list.clientWidth / 2;
      const card = [...list.children].filter(child => child instanceof HTMLElement)
        .sort((a, b) => Math.abs(a.offsetLeft + a.offsetWidth / 2 - middle) - Math.abs(b.offsetLeft + b.offsetWidth / 2 - middle))[0];
      if (card && Number(card.dataset.post) !== active?.id) choosePost(Number(card.dataset.post), {}, false);
    }, 140);
  }
  useEffect(() => () => clearTimeout(settle.current), []);

  const noun = (count: number) => kind === "homes" ? (de ? (count === 1 ? "Angebot" : "Angebote") : (count === 1 ? "home" : "homes"))
    : (de ? (count === 1 ? "Gesuch" : "Gesuche") : (count === 1 ? "seeker" : "seekers"));
  const heading = kind === "people" ? (active ?? shown[0])?.title : area === null ? (wide ? (de ? `${place.name} und Umgebung` : `${place.name} & surroundings`) : place.name) : area;

  /** The part of town the cards are from, after the city in the title bar. */
  const from = area ?? active?.spots[0]?.name ?? null;
  const part = from !== place.name ? from : null;
  const open = kind === "people" ? part !== null : area !== null || active !== null;

  const pinSource = `/brand-lab/noticeglobe/pin-${kind === "homes" ? "home.png" : "search.png?v=approved-mane"}`;
  /** A home's photo with its price. */
  const picturePin = (post: MapPost, piled = 1) => <span className={styles.polaroid}>
    {post.photo ? <img src={post.photo} alt="" draggable={false} /> : <img className={styles.noPhoto} src="/brand-lab/noticeglobe/pin-home.png" alt="" draggable={false} />}
    {piled > 1 ? <span>{piled} {noun(piled)}</span> : <span className="monetary-amount">{post.price}</span>}
  </span>;
  const overlay = map && <div ref={layer} className={styles.pins}>
    {labels.map(({ name, lat, lng, dy, ids, photos }) => {
      const at = { className: styles.label, "data-lat": lat, "data-lng": lng, "data-dx": 0, "data-dy": dy,
        "data-on": area === name || (lit !== undefined && ids.includes(lit)) || undefined };
      const city = far && name === place.name;
      const closer = { type: "button" as const, "aria-label": `${name}, ${ids.length} ${noun(ids.length)}`, onClick: () => { if (kind === "people") openTown(ids); else if (city) openCity(); else chooseArea(name); } };
      if (!photos) return <button key={name} {...at} {...closer}>
        <img src={pinSource} alt="" draggable={false} /><span className={styles.name}>{name}{ids.length > 1 && <> <b>{ids.length}</b></>}</span>
      </button>;
      return <div key={name} {...at} data-photos>
        <div className={styles.row}>{ids.map(id => {
          const post = byId.get(id);
          // The open card shows the photo, and our pin marks the place.
          if (!post || id === lit) return <img key={id} src={pinSource} alt="" draggable={false} />;
          return <button key={id} type="button" data-posts={id} aria-label={[post.title, post.price].filter(Boolean).join(", ")}
            onClick={event => { remember(event.currentTarget); choosePost(id, city ? {} : { area: name }); }}>{picturePin(post)}</button>;
        })}</div>
        <button {...closer}><span className={styles.name}>{name}</span></button>
      </div>;
    })}
    {standing.map(({ key, lat, lng, dx, dy, posts: pile }) => {
      const ids = [...new Set(pile.map(({ id }) => id))];
      const open = lit !== undefined && ids.includes(lit);
      const top = byId.get(open ? lit : ids[0]);
      if (!top) return null;
      return <button key={key} type="button" className={open ? styles.spot : styles.home} data-posts={ids.join(" ")}
        data-lat={lat} data-lng={lng} data-dx={dx} data-dy={dy} data-pile={ids.length > 1 || undefined}
        data-around={open ? areaM(pile[0].spot.kind) : undefined} data-on={open || undefined} data-quiet={area !== null && !pile.some(({ spot }) => spot.name === area) || undefined}
        aria-pressed={open} aria-label={ids.length > 1 ? `${ids.length} ${noun(ids.length)}` : [top.title, top.price].filter(Boolean).join(", ")}
        onClick={event => openPile(ids, pile.map(({ spot }) => spot), event.currentTarget)}>
        {/* The card shows the picture now, so our pin marks the place. */}
        {open ? <img src={pinSource} alt="" draggable={false} /> : <><img src={pinSource} alt="" draggable={false} />{picturePin(top, ids.length)}</>}
      </button>;
    })}
  </div>;

  return <><div className={`${styles.split} ${leaving ? crossing.leaving : ""} ${fromGlobe ? crossing.arrived : ""}`} data-open={active ? true : undefined} ref={frame}><div className={styles.frame} data-kind={kind}>
    <WindowTitleBar className={styles.bar} label={<p className={styles.place}>
      {open ? <button type="button" aria-label={de ? `Zurück zu ganz ${place.name}` : `Back to all of ${place.name}`} onClick={() => chooseArea(null)}>{place.name}</button>
        : <span>{wide ? (de ? `${place.name} und Umgebung` : `${place.name} & surroundings`) : `${place.name}, ${place.country}`}</span>}
      {open && part && <><i aria-hidden>›</i><span>{part}</span></>}
    </p>} action={<span className={styles.count}>{count}</span>} />
    <section className={styles.stage} aria-label={de ? `Karte von ${place.name}` : `Map of ${place.name}`}>
      <div ref={box} className={styles.map} />
      {/* Inside the map's own canvas, so that a drag can also start on a pin. */}
      {map && createPortal(overlay, map.getCanvasContainer())}
      {fromGlobe && <div ref={curtain} className={crossing.globe} aria-hidden="true" />}
      {failed === "map" && <p role="status" className={styles.unavailable}>{de ? "Die Karte ist auf diesem Gerät nicht verfügbar." : "The map isn’t available on this device."}</p>}
      {failed === "tiles" && <Notification tone="error" announce="polite" className={styles.noTiles}>
        {de ? "Der Kartenhintergrund konnte nicht geladen werden." : "The map background couldn’t load. The pins are still in the right places."}
      </Notification>}
    </section>
  </div>
    <section className={styles.sheet} aria-label={heading} data-open={active ? true : undefined} ref={sheet}>
      <header className={styles.heading}>
        <h2>{shown.length > 1 ? `${index + 1} ${de ? "von" : "of"} ${shown.length}` : heading}</h2>
        {shown.length > 1 && <div className={styles.arrows}>
          <button type="button" aria-label={de ? "Vorheriger Beitrag" : "Previous post"} disabled={index === 0} onClick={() => step(-1)}>‹</button>
          <button type="button" aria-label={de ? "Nächster Beitrag" : "Next post"} disabled={index === shown.length - 1} onClick={() => step(1)}>›</button>
        </div>}
        <button type="button" aria-label={de ? "Schließen" : "Close"}
          onClick={closeCard}><PixelIcon name="close" size={14} /></button>
      </header>
      <div ref={cards} className={styles.cards} data-kind={kind} onScroll={swiped} onPointerDown={() => { swiping.current = true; }} onWheel={() => { swiping.current = true; }} tabIndex={-1}>
        {shown.map(post => <div key={post.id} data-post={post.id} data-placed={placeNamed(post) || undefined}>{post.card}</div>)}
      </div>
    </section>
  </div>
  <div className={styles.note}>
    {kind === "homes" && <p>{de ? "Gebiete sind ungefähr." : "Areas are approximate."}</p>}
    {/* The map data's licences ask for this credit. Beside the map is fine, so nothing covers the map itself. */}
    <p className={styles.credit}>
      © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>,{" "}
      <a href="https://www.openmaptiles.org" target="_blank" rel="noopener noreferrer">OpenMapTiles</a>
    </p>
  </div>
  </>;
}
