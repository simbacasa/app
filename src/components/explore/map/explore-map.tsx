"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { PixelIcon } from "@/components/brand/v2/analog";
import { ProfileSticker } from "@/components/profile-sticker";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { Notification } from "@/components/v6/notification";
import { isCrowded, mapLabels, mapPins, type MapSpot } from "@/lib/explore-map";
import type { StickerPreferences } from "@/lib/profile-sticker";
import { circle, mapStyle } from "./map-style";
import styles from "./explore-map.module.css";

export type MapPost = {
  id: number;
  spots: MapSpot[];
  /** What screen readers hear for the pin. */
  title: string;
  /** Homes: the price below the photo. */
  price?: string;
  photo?: string | null;
  person?: { name: string; image?: string | null; sticker?: StickerPreferences | null };
  card: ReactNode;
};
type Place = { name: string; country: string; lat: number; lng: number };
type Chosen = { area: string | null; post: number | null };

/** From here on every post has its own pin. */
const closeUp = 11.9;
/** Below this, with towns around it, the city itself is a single label. */
const farOut = 9.75;
/** The posts that name no neighbourhood. */
const anywhere = "";
const sizes = { homes: { width: 94, height: 84 }, people: { width: 60, height: 64 }, prices: { width: 66, height: 32 } };
/** Where someone left the map, so that coming back from a post shows the same piece of it. */
const left = new Map<string, Chosen & { center: [number, number]; zoom: number }>();

export function ExploreMap({ kind, posts, place, scope, wide, de }: {
  kind: "homes" | "people";
  posts: MapPost[];
  place: Place;
  /** The neighbourhoods, distance or surroundings picked. Another choice moves the map. */
  scope: string;
  /** The towns around the city are on the map too. */
  wide: boolean;
  de: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const cards = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [failed, setFailed] = useState<"map" | "tiles" | null>(null);
  const [zoom, setZoom] = useState(10);
  const [chosen, setChosen] = useState<Chosen>({ area: null, post: null });
  const [hovered, setHovered] = useState<number | null>(null);
  /** Only a swipe chooses another pin, not cards that move because of one. */
  const swiping = useRef(false);

  const placed = useMemo(() => posts.flatMap(post => post.spots.map(spot => ({ id: post.id, spot }))), [posts]);
  const byId = useMemo(() => new Map(posts.map(post => [post.id, post])), [posts]);
  const flexible = posts.filter(post => !post.spots.length);
  const areas = new Set(placed.map(({ spot }) => spot.name)).size;
  /** Nobody here names a neighbourhood: one pin for the whole city. */
  const whole = areas === 0;
  const near = !whole && (zoom >= closeUp || areas < 2);
  const far = zoom < farOut && placed.some(({ spot }) => spot.outside);
  const labels = useMemo(() => near ? [] : mapLabels(far || whole ? [
    ...placed.map(({ id, spot }) => ({ id, spot: spot.outside ? spot : { ...place, kind: "town" as const } })),
    ...posts.filter(post => !post.spots.length).map(({ id }) => ({ id, spot: { ...place, kind: "town" as const } })),
  ] : placed, zoom, { height: 56, room: 24 }), [near, far, whole, placed, posts, place, zoom]);
  /** Where many homes lie close together only their prices fit. Closer up the photos come back. */
  const prices = useMemo(() => near && kind === "homes" && isCrowded(placed, zoom, sizes.homes), [near, kind, placed, zoom]);
  const pins = useMemo(() => near ? mapPins(placed, zoom, sizes[prices ? "prices" : kind]) : [], [near, placed, zoom, kind, prices]);

  const inArea = (post: MapPost, area: string | null) => area === null
    || (area === anywhere ? !post.spots.length : post.spots.some(spot => spot.name === area));
  // Filters can take the chosen neighbourhood or post away.
  const area = chosen.area !== null && posts.some(post => inArea(post, chosen.area)) ? chosen.area : null;
  const shown = area === null ? posts : posts.filter(post => inArea(post, area));
  const active = shown.find(post => post.id === chosen.post) ?? null;
  const lit = hovered ?? active?.id;

  /** Room for the labels and buttons, and on phones for the cards once they are up. */
  const padding = useCallback((withCards: boolean) => {
    const phone = !matchMedia("(min-width: 1024px)").matches;
    const bottom = withCards && phone ? (cards.current?.parentElement?.offsetHeight ?? 0) + 44 : 48;
    const room = (box.current?.offsetHeight ?? 600) - bottom;
    return { top: room < 240 ? 48 : 76, left: 76, right: withCards && !phone ? 440 : 80, bottom };
  }, []);
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fit = useCallback((target: MapLibreMap, points: { lat: number; lng: number }[], maxZoom: number, withCards: boolean, duration = 700) => {
    const lats = points.map(point => point.lat), lngs = points.map(point => point.lng);
    target.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]],
      { padding: padding(withCards), maxZoom, duration: calm() ? 0 : duration });
  }, [padding]);

  useEffect(() => {
    let cancelled = false;
    let instance: MapLibreMap | undefined;
    let observer: ResizeObserver | undefined;
    (async () => {
      const maplibre = await import("maplibre-gl");
      if (cancelled || !box.current) return;
      // Next's bundler breaks the library's own worker. See listings-map.tsx.
      maplibre.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");
      instance = new maplibre.Map({
        container: box.current, style: mapStyle, center: [place.lng, place.lat], zoom: 8.5, minZoom: 6, maxZoom: 15.5,
        attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, touchPitch: false,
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
    const before = first ? left.get(location.search) : undefined;
    if (before) {
      map.jumpTo({ center: before.center, zoom: before.zoom });
      setChosen({ area: before.area, post: before.post });
      if (before.post !== null) requestAnimationFrame(() => requestAnimationFrame(() => showCard(before.post!)));
      return;
    }
    setChosen({ area: null, post: null });
    fit(map, placed.length ? placed.map(({ spot }) => spot) : [place], placed.length > 1 ? 12.5 : 11.5, false, first ? 1100 : 900);
  }, [map, placeKey, placed, place, fit]);
  useEffect(() => {
    if (!map) return;
    const keep = () => { const { lng, lat } = map.getCenter(); left.set(location.search, { ...chosen, center: [lng, lat], zoom: map.getZoom() }); };
    keep();
    map.on("moveend", keep);
    return () => { map.off("moveend", keep); };
  }, [map, chosen]);

  // Pins are ordinary buttons on top of the map. They follow it without React.
  useLayoutEffect(() => {
    if (!map) return;
    const follow = () => {
      const { clientWidth: width, clientHeight: height } = map.getContainer();
      for (const pin of layer.current?.children ?? []) {
        if (!(pin instanceof HTMLElement)) continue;
        const point = map.project([Number(pin.dataset.lng), Number(pin.dataset.lat)]);
        const [x, y] = [point.x + Number(pin.dataset.dx), point.y + Number(pin.dataset.dy)];
        pin.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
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
  }, [map, labels, pins]);

  // Where the chosen home or search is: 500 m around a street, otherwise the neighbourhood.
  useEffect(() => {
    if (!map) return;
    const draw = () => (map.getSource("around") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection",
      features: (active?.spots ?? []).filter(spot => spot.kind !== "town").map(spot => ({ type: "Feature", properties: {},
        geometry: { type: "Polygon", coordinates: [circle(spot, spot.kind === "street" ? 500 : 900)] } })) });
    if (map.getSource("around")) draw();
    else { map.once("styledata", draw); return () => { map.off("styledata", draw); }; }
  }, [map, active]);

  useEffect(() => {
    if (!map) return;
    // A tap beside the pins. The map hears taps on the pins too.
    const clear = ({ originalEvent }: { originalEvent: MouseEvent }) => {
      if (!(originalEvent.target as Element).closest("button")) setChosen({ area: null, post: null });
    };
    map.on("click", clear);
    return () => { map.off("click", clear); };
  }, [map]);

  function showCard(id?: number) {
    const list = cards.current;
    const card = id === undefined ? list?.firstElementChild : list?.querySelector(`[data-post="${id}"]`);
    if (!list || !(card instanceof HTMLElement)) return;
    swiping.current = false;
    list.scrollTo({ left: card.offsetLeft - parseFloat(getComputedStyle(list).paddingLeft), behavior: calm() ? "auto" : "smooth" });
  }
  function choosePost(id: number, next: Partial<Chosen> = {}, scroll = true) {
    setChosen({ area, ...next, post: id });
    const spots = byId.get(id)?.spots ?? [];
    if (map && spots.length) {
      const point = map.project([spots[0].lng, spots[0].lat]);
      const room = padding(true);
      const { clientWidth, clientHeight } = map.getContainer();
      const visible = point.x > room.left && point.x < clientWidth - room.right && point.y > room.top && point.y < clientHeight - room.bottom;
      if (spots.length > 1) fit(map, spots, 12.5, true);
      else if (!visible || !near) fit(map, spots, Math.max(map.getZoom(), 12.6), true, 600);
    }
    if (scroll) requestAnimationFrame(() => showCard(id));
  }
  function chooseArea(name: string | null) {
    setChosen({ area: name, post: null });
    requestAnimationFrame(() => showCard());
    if (map && whole) fit(map, [place], map.getZoom(), name !== null);
    if (!map || name === anywhere) return;
    const spots = placed.filter(({ spot }) => name === null || spot.name === name).map(({ spot }) => spot);
    if (spots.length) fit(map, spots, name === null ? 12.5 : 13.2, name !== null);
  }
  function openCity() {
    setChosen({ area: null, post: null });
    const inside = placed.filter(({ spot }) => !spot.outside).map(({ spot }) => spot);
    if (map) fit(map, inside.length ? inside : [place], 12.5, false);
  }
  /** Several posts on a pile: closer, or one after the other when they can't come apart. */
  function openPile(ids: number[], spots: MapSpot[]) {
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
      if (!list || !swiping.current || list.scrollWidth <= list.clientWidth) return;
      const middle = list.scrollLeft + list.clientWidth / 2;
      const card = [...list.children].filter(child => child instanceof HTMLElement)
        .sort((a, b) => Math.abs(a.offsetLeft + a.offsetWidth / 2 - middle) - Math.abs(b.offsetLeft + b.offsetWidth / 2 - middle))[0];
      if (card && Number(card.dataset.post) !== active?.id) choosePost(Number(card.dataset.post), {}, false);
    }, 140);
  }
  useEffect(() => () => clearTimeout(settle.current), []);

  const noun = (count: number) => kind === "homes" ? (de ? (count === 1 ? "Angebot" : "Angebote") : (count === 1 ? "home" : "homes"))
    : (de ? (count === 1 ? "Gesuch" : "Gesuche") : (count === 1 ? "seeker" : "seekers"));
  const flexibleLabel = kind === "people" ? (de ? "überall" : `happy anywhere in ${place.name}`) : (de ? "ohne Stadtteil" : `somewhere in ${place.name}`);
  const heading = area === null ? (wide ? (de ? `${place.name} und Umgebung` : `${place.name} & surroundings`) : place.name)
    : area === anywhere ? (kind === "people" ? (de ? `Überall in ${place.name}` : `Happy anywhere in ${place.name}`) : place.name) : area;

  /** The part of town the cards are from, after the city in the title bar. */
  const part = area === anywhere ? (whole ? null : kind === "people" ? (de ? "Überall" : "Happy anywhere") : (de ? "Ohne Stadtteil" : "Somewhere in the city"))
    : area ?? (active?.spots.length === 1 ? active.spots[0].name : null);
  const open = area !== null || active !== null;
  const close = () => { if (area) chooseArea(null); else setChosen({ area: null, post: null }); };

  const pinSource = `/brand-lab/noticeglobe/pin-${kind === "homes" ? "home.png" : "search.png?v=approved-mane"}`;
  const overlay = map && <div ref={layer} className={styles.pins}>
    {labels.map(({ name, lat, lng, dy, ids }) => <button key={name} type="button" className={styles.label}
      data-lat={lat} data-lng={lng} data-dx={0} data-dy={dy} data-on={area === name || (whole && area === anywhere) || (lit !== undefined && ids.includes(lit)) || undefined}
      aria-label={`${name}, ${ids.length} ${noun(ids.length)}`} onClick={() => { if (whole) chooseArea(anywhere); else if (far && name === place.name) openCity(); else chooseArea(name); }}>
      <img src={pinSource} alt="" draggable={false} /><span>{name} <b>{ids.length}</b></span>
    </button>)}
    {pins.map(({ key, lat, lng, dx, dy, posts: pile }) => {
      const ids = [...new Set(pile.map(({ id }) => id))];
      const top = byId.get(lit !== undefined && ids.includes(lit) ? lit : ids[0]);
      if (!top) return null;
      return <button key={key} type="button" className={kind === "homes" ? styles.home : styles.person}
        data-lat={lat} data-lng={lng} data-dx={dx} data-dy={dy} data-pile={ids.length > 1 || undefined} data-small={prices && top.id !== lit || undefined}
        data-on={top.id === lit || undefined} data-quiet={area !== null && !pile.some(({ spot }) => spot.name === area) || undefined}
        aria-pressed={top.id === active?.id} aria-label={ids.length > 1 ? `${ids.length} ${noun(ids.length)}` : [top.title, top.price].filter(Boolean).join(", ")}
        onClick={() => openPile(ids, pile.map(({ spot }) => spot))}>
        {kind === "homes" ? <span className={styles.polaroid}>
          {prices && top.id !== lit ? null : top.photo ? <img src={top.photo} alt="" draggable={false} /> : <img className={styles.noPhoto} src="/brand-lab/noticeglobe/pin-home.png" alt="" draggable={false} />}
          {ids.length > 1 && top.id !== lit ? <span>{ids.length} {noun(ids.length)}</span> : <span className="monetary-amount">{top.price}</span>}
        </span> : top.person && <ProfileSticker size="compact" showName={false} {...top.person} preferences={top.person.sticker} className={styles.sticker} />}
        {kind === "people" && ids.length > 1 && <b>{ids.length}</b>}
      </button>;
    })}
  </div>;

  return <div className={styles.frame} data-kind={kind}>
    <WindowTitleBar className={styles.bar} label={<p className={styles.place}>
      {open ? <button type="button" aria-label={de ? `Zurück zu ganz ${place.name}` : `Back to all of ${place.name}`} onClick={close}>{place.name}</button>
        : <span>{wide ? (de ? `${place.name} und Umgebung` : `${place.name} & surroundings`) : `${place.name}, ${place.country}`}</span>}
      {open && part && part !== place.name && <><i aria-hidden>›</i><span>{part}</span></>}
    </p>} action={open && <button type="button" className={styles.away} aria-label={de ? "Schließen" : "Close"} onClick={close}><PixelIcon name="close" size={12} /></button>} />
    <section className={styles.stage} aria-label={de ? `Karte von ${place.name}` : `Map of ${place.name}`}>
      <div ref={box} className={styles.map} />
      {/* Inside the map's own canvas, so that a drag can also start on a pin. */}
      {map && createPortal(overlay, map.getCanvasContainer())}
      {flexible.length > 0 && !whole && <button type="button" className={styles.flexible} aria-pressed={area === anywhere} onClick={() => chooseArea(anywhere)}>
        {flexible.length} {flexibleLabel}
      </button>}
      {failed === "map" && <p role="status" className={styles.unavailable}>{de ? "Die Karte ist auf diesem Gerät nicht verfügbar." : "The map isn’t available on this device."}</p>}
      {failed === "tiles" && <Notification tone="error" announce="polite" className={styles.noTiles}>
        {de ? "Der Kartenhintergrund konnte nicht geladen werden." : "The map background couldn’t load. The pins are still in the right places."}
      </Notification>}
    </section>
    <section className={styles.sheet} aria-label={heading} data-open={open || undefined}>
      <header className={styles.heading}>
        <h2>{shown.length > 1 ? `${index + 1} ${de ? "von" : "of"} ${shown.length}` : heading}</h2>
        {shown.length > 1 && <div className={styles.arrows}>
          <button type="button" aria-label={de ? "Vorheriger Beitrag" : "Previous post"} disabled={index === 0} onClick={() => step(-1)}>‹</button>
          <button type="button" aria-label={de ? "Nächster Beitrag" : "Next post"} disabled={index === shown.length - 1} onClick={() => step(1)}>›</button>
        </div>}
        <button type="button" aria-label={de ? "Schließen" : "Close"}
          onClick={close}><PixelIcon name="close" size={14} /></button>
      </header>
      <div ref={cards} className={styles.cards} onScroll={swiped} onPointerDown={() => { swiping.current = true; }} onWheel={() => { swiping.current = true; }} tabIndex={-1}>
        {shown.map(post => <div key={post.id} data-post={post.id} data-on={post.id === lit || undefined}
          onMouseEnter={() => setHovered(post.id)} onMouseLeave={() => setHovered(null)}
          onFocus={() => setHovered(post.id)} onBlur={() => setHovered(null)}>{post.card}</div>)}
      </div>
    </section>
  </div>;
}
