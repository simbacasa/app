"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useRouter } from "next/navigation";
import { GlobeCanvas } from "@/components/noticeglobe/noticeglobe";
import { ClusterMenu } from "@/components/noticeglobe/cluster-menu";
import { PinLabel } from "@/components/noticeglobe/pin-label";
import { subsolarPoint } from "@/components/noticeglobe/atmosphere";
import { projectVisibleDestination, type View } from "@/components/noticeglobe/projection";
import { ExploreLink, useExploreNavigate } from "../updates";
import type { GlobePlace } from "@/lib/explore-map";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { arrivedFrom, showWhole, endCrossing, globeView, keepGlobeView, leaveForMap, warmCity, warmMap } from "./crossing";
import { cities, closestZoom, nearbyZoom, pinRoom, turned, zoomed } from "./globe-zoom";
import crossing from "./crossing.module.css";
import styles from "./explore-globe.module.css";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const sides = ["below", "above", "right", "left"] as const;
type Side = typeof sides[number];
type Group = { places: GlobePlace[]; cities: number; count: number; x: number; y: number };

/** Explore's map before a place is chosen: our globe, with how many posts each place has. */
export function ExploreGlobe({ kind, places, de }: { kind: "homes" | "people"; places: GlobePlace[]; de: boolean }) {
  const navigate = useExploreNavigate();
  const router = useRouter();
  /** Zoomed out from a city: the globe comes from close by, turned to it. */
  const [fromMap] = useState(() => arrivedFrom("globe") !== null);
  const frame = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  /** What the fingers have done since the first one went down. */
  const move = useRef({ far: 0, moved: false });
  const turning = useRef(0);
  const [view, setView] = useState<View>(() => globeView() ?? { lat: 41, lng: 13.405 });
  const [sun, setSun] = useState<View>();
  const [width, setWidth] = useState(360);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<{ places: GlobePlace[]; x: number; y: number; trigger: HTMLElement } | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const [going, setGoing] = useState(false);
  const fail = useCallback(() => setFailed(true), []);
  const arrive = useCallback(() => {
    const canvas = stage.current?.querySelector("canvas");
    if (!fromMap || !canvas || calm()) { setReady(true); return; }
    // The pins wait until the globe has its size.
    const landed = () => setReady(true);
    canvas.animate([{ scale: 2.2, opacity: 0 }, { opacity: 1, offset: .4 }, { scale: 1, opacity: 1 }],
      { duration: 650, easing: "cubic-bezier(.2, .7, .3, 1)" }).finished.then(landed, landed);
  }, [fromMap]);

  useEffect(() => {
    setSun(subsolarPoint(Date.now()));
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    if (stage.current) observer.observe(stage.current);
    return () => { observer.disconnect(); cancelAnimationFrame(turning.current); };
  }, []);
  useEffect(() => {
    endCrossing();
    const timer = setTimeout(warmMap, 600);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => { keepGlobeView(view); }, [view]);
  useEffect(() => { if (ready) showWhole(frame.current); }, [ready]);

  const towns = useMemo(() => cities(places), [places]);
  const closest = useMemo(() => closestZoom(towns, width), [towns, width]);
  // Out of a city one first sees the cities around it. The whole globe is the next step.
  const landing = useRef(fromMap);
  useLayoutEffect(() => {
    if (landing.current) setView(now => ({ ...now, zoom: nearbyZoom(towns, now, closest) }));
  }, [towns, closest]);
  useEffect(() => { if (ready) landing.current = false; }, [ready]);
  const change = (next: (now: View) => View) => {
    cancelAnimationFrame(turning.current);
    setOpen(null);
    setView(next);
  };
  /** A point on the screen, measured from the globe's middle in parts of its width. */
  const fromMiddle = (x: number, y: number) => {
    const box = stage.current!.getBoundingClientRect();
    return { x: (x - box.left) / box.width - .5, y: (y - box.top) / box.height - .5 };
  };
  const pair = () => {
    const [a, b] = [...fingers.current.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.max(30, Math.hypot(a.x - b.x, a.y - b.y)) };
  };

  function press(event: PointerEvent<HTMLDivElement>) {
    if (going || (event.target as HTMLElement).closest("[role=listbox]") || (event.pointerType === "mouse" && event.button !== 0)) return;
    if (!fingers.current.size) move.current = { far: 0, moved: false };
    if (fingers.current.size > 1) return;
    fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (fingers.current.size === 2) move.current.moved = true;
    if (!(event.target as HTMLElement).closest("button")) setOpen(null);
  }
  function drag(event: PointerEvent<HTMLDivElement>) {
    const before = fingers.current.get(event.pointerId);
    if (!before || going) return;
    const now = { x: event.clientX, y: event.clientY };
    const { current } = move;
    current.far += Math.hypot(now.x - before.x, now.y - before.y);
    // A tap on a pin trembles a little. Only a real move turns the globe.
    if (!current.moved && current.far < 6) { fingers.current.set(event.pointerId, now); return; }
    current.moved = true;
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.setPointerCapture(event.pointerId);
    const was = fingers.current.size === 2 ? pair() : { ...before, apart: 0 };
    fingers.current.set(event.pointerId, now);
    const is = fingers.current.size === 2 ? pair() : { ...now, apart: 0 };
    const x = (is.x - was.x) / width, y = (is.y - was.y) / width;
    if (!is.apart) { change(view => turned(view, x, y)); return; }
    const at = fromMiddle(is.x, is.y);
    change(view => zoomed(turned(view, x, y), (view.zoom ?? 1) * is.apart / was.apart, closest, at));
  }
  function lift(event: PointerEvent) {
    fingers.current.delete(event.pointerId);
  }

  function nearestToMiddle() {
    const away = (group: Group) => Math.hypot(group.x - .5, group.y - .5);
    return [...groups].sort((a, b) => away(a) - away(b))[0]?.places[0];
  }
  function glide(to: View, duration: number, then?: () => void) {
    cancelAnimationFrame(turning.current);
    const from = view, start = performance.now();
    const delta = ((to.lng - from.lng + 540) % 360) - 180, zoom = from.zoom ?? 1;
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration)), eased = 1 - (1 - t) ** 3;
      setView({ lat: from.lat + (to.lat - from.lat) * eased, lng: from.lng + delta * eased, zoom: zoom + ((to.zoom ?? 1) - zoom) * eased });
      if (t < 1) turning.current = requestAnimationFrame(step);
      else then?.();
    };
    turning.current = requestAnimationFrame(step);
  }
  /** One step closer or further, as with the map's own buttons. */
  function zoomBy(way: 1 | -1) {
    if (going) return;
    setOpen(null);
    const zoom = Math.min(closest, Math.max(1, (view.zoom ?? 1) * 2 ** way));
    // Places nearby come along to the middle, otherwise steps could end in the sea.
    const place = way > 0 ? nearestToMiddle() : null;
    const lng = place ? ((place.lng - view.lng + 540) % 360) - 180 : 0;
    const to = place ? { lat: view.lat + (place.lat - view.lat) / 2, lng: view.lng + lng / 2, zoom } : { ...view, zoom };
    if (calm()) setView(to);
    else glide(to, 260);
  }

  // React's own wheel listener can't keep the page from scrolling.
  const wheel = useRef<(event: WheelEvent) => void>(undefined);
  // The same roll or pinch that left the map must not rush on to the whole globe.
  const rolled = useRef({ at: 0, here: false, rest: fromMap });
  useEffect(() => {
    wheel.current = event => {
      if (going || !ready) { event.preventDefault(); return; }
      const out = event.deltaY > 0;
      if (out && (view.zoom ?? 1) <= 1 && !event.ctrlKey) return;
      event.preventDefault();
      const at = fromMiddle(event.clientX, event.clientY);
      const by = event.deltaY * (event.deltaMode ? 40 : event.ctrlKey ? 5 : 1);
      change(now => zoomed(now, (now.zoom ?? 1) * 2 ** (-by / 450), closest, at));
    };
  });
  useEffect(() => {
    const box = stage.current;
    if (!box) return;
    // Who scrolls the page and passes the globe on the way keeps scrolling.
    const begin = (event: WheelEvent) => {
      if (event.timeStamp - rolled.current.at > 250) { rolled.current.rest = false; rolled.current.here = event.target instanceof Node && box.contains(event.target); }
      rolled.current.at = event.timeStamp;
    };
    const roll = (event: WheelEvent) => {
      if ((event.target as Element).closest("[role=listbox]")) return;
      if (rolled.current.rest) event.preventDefault();
      else if (rolled.current.here || event.ctrlKey) wheel.current?.(event);
    };
    if (rolled.current.rest) rolled.current.at = performance.now();
    window.addEventListener("wheel", begin, { capture: true, passive: true });
    box.addEventListener("wheel", roll, { passive: false });
    return () => { window.removeEventListener("wheel", begin, true); box.removeEventListener("wheel", roll); };
  }, [failed]);

  /** A city's homes can load while the pointer is on its pin. */
  const expect = (place: GlobePlace) => router.prefetch(place.href, { kind: "full" });

  /** Turns to the place, then its map grows out of the globe. */
  function visit(place: GlobePlace) {
    if (going) return;
    setOpen(null);
    expect(place);
    warmCity(place);
    const leave = () => { leaveForMap(stage.current?.querySelector("canvas")); navigate(place.href); };
    if (calm()) { navigate(place.href); return; }
    setGoing(true);
    glide({ ...view, lat: place.lat, lng: place.lng }, 320, leave);
  }

  // Cities too close for a pin each share one, until someone zooms in.
  const groups: Group[] = [];
  for (const city of towns) {
    const point = projectVisibleDestination(city[0].lat, city[0].lng, view);
    if (!point) continue;
    const count = city.reduce((sum, place) => sum + place.count, 0);
    const near = groups.find(group => Math.hypot(group.x - point.x, group.y - point.y) * width < pinRoom);
    if (near) { near.places.push(...city); near.count += count; near.cities++; }
    else groups.push({ places: [...city], cities: 1, count, x: point.x, y: point.y });
  }
  /** Closer up the names stand beside their pins, wherever they cover nothing. */
  const named = new Map<Group, Side>();
  const near = (view.zoom ?? 1) >= 1.9;
  const taken = near ? groups.map(({ x, y }) => ({ left: x * width - 20, right: x * width + 14, top: y * width - 34, bottom: y * width + 2 })) : [];
  if (near) groups.forEach((group, index) => {
    if (group.cities > 1) return;
    const x = group.x * width, y = group.y * width, half = group.places[0].name.length * 4 + 2;
    const side = sides.find(side => {
      const middle = x + (side === "right" ? half + 15 : side === "left" ? -half - 21 : 0);
      const top = y + (side === "below" ? 4 : side === "above" ? -52 : -26);
      const own = { left: middle - half, right: middle + half, top, bottom: top + 17 };
      if (own.left < -12 || own.right > width + 12 || taken.some((other, at) => at !== index
        && own.left < other.right && other.left < own.right && own.top < other.bottom && other.top < own.bottom)) return false;
      taken.push(own);
      return true;
    });
    if (side) named.set(group, side);
  });
  const pin = `/brand-lab/noticeglobe/pin-${kind === "homes" ? "home.png" : "search.png?v=approved-mane"}`;
  const noun = (count: number) => kind === "homes" ? (de ? (count === 1 ? "Angebot" : "Angebote") : (count === 1 ? "home" : "homes"))
    : (de ? (count === 1 ? "Gesuch" : "Gesuche") : (count === 1 ? "seeker" : "seekers"));

  const total = places.reduce((sum, place) => sum + place.count, 0);
  const hint = kind === "homes" ? (de ? "Wähle einen Ort und sieh seine Angebote" : "Pick a place to see its homes")
    : (de ? "Wähle einen Ort und sieh, wer dort sucht" : "Pick a place to see who’s looking there");
  return <div ref={frame} className={`${styles.frame} ${going ? crossing.leaving : ""} ${fromMap ? crossing.arrived : ""}`} data-kind={kind}>
    <WindowTitleBar className={styles.bar} label={<p>{hint}</p>} action={<span className={styles.total}>{total} {noun(total)}</span>} />
    {!failed && <div ref={stage} role="region" tabIndex={0} className={styles.stage} data-going={going || undefined}
      aria-label={de ? "Globus mit Pfeiltasten drehen, mit Plus und Minus zoomen" : "Globe. Use arrow keys to rotate, plus and minus to zoom."}
      onPointerDown={press} onPointerMove={drag} onPointerUp={lift} onPointerCancel={lift}
      onClickCapture={event => {
        // The end of a drag that began on a pin is no tap on it.
        if (event.detail > 0 && move.current.moved) { event.preventDefault(); event.stopPropagation(); }
        move.current.moved = false;
      }}
      onKeyDown={event => {
        if (event.target !== stage.current || event.metaKey || event.ctrlKey || event.altKey) return;
        const by = { ArrowLeft: [.1, 0], ArrowRight: [-.1, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[event.key];
        const way = { "+": 1, "=": 1, "-": -1 }[event.key] as 1 | -1 | undefined;
        if (!by && !way) return;
        event.preventDefault();
        if (by) change(now => turned(now, by[0], by[1]));
        else zoomBy(way!);
      }}>
      <GlobeCanvas view={view} sun={sun} night="refined" onFailure={fail} onReady={arrive} />
      {ready && !going && groups.map(group => {
        const [first, ...others] = group.places;
        const key = first.href;
        const names = group.places.map(place => place.label).join(", ");
        return <div key={key} className={styles.spot} style={{ left: `${(group.x * 100).toFixed(3)}%`, top: `${(group.y * 100).toFixed(3)}%` }}>
          <button type="button" className={styles.pin} aria-label={`${names}, ${group.count} ${noun(group.count)}`}
            aria-haspopup={others.length ? "listbox" : undefined} aria-expanded={others.length ? Boolean(open?.places.includes(first)) : undefined}
            onPointerEnter={() => { if (!others.length) expect(first); }} onPointerDown={() => { if (!others.length) expect(first); }} onFocus={() => { if (!others.length) expect(first); }}
            onClick={event => {
              if (!others.length) visit(first);
              else if (open) setOpen(null);
              else setOpen({ places: [...group.places].sort((a, b) => a.label.localeCompare(b.label)), x: group.x, y: group.y, trigger: event.currentTarget });
            }}>
            {others.length > 0 && <img src={pin} alt="" draggable={false} />}
            <img src={pin} alt="" draggable={false} />
            {named.has(group) && <span aria-hidden="true" className={styles.name} data-side={named.get(group)}>{first.name}</span>}
            {!open && !(named.has(group) && !others.length) && <PinLabel names={group.places.map(place => place.label)} de={de} x={group.x * width} stageWidth={width} below={group.y < .15} className={styles.label} />}
          </button>
        </div>;
      })}
      {open && <ClusterMenu id="explore-globe-places" stage={stage} stageWidth={width} anchor={open} label={de ? "Reiseziele" : "Destinations"}
        options={open.places.map(place => place.label)} onClose={close} onSelect={index => visit(open.places[index])} />}
    </div>}
    {!failed && <div className={styles.zoom}>
      <button type="button" aria-label={de ? "Heranzoomen" : "Zoom in"} title={de ? "Heranzoomen" : "Zoom in"} disabled={(view.zoom ?? 1) > closest - .01} onClick={() => zoomBy(1)} />
      <button type="button" aria-label={de ? "Herauszoomen" : "Zoom out"} title={de ? "Herauszoomen" : "Zoom out"} disabled={(view.zoom ?? 1) <= 1} onClick={() => zoomBy(-1)} />
    </div>}
    {failed ? <nav aria-label={de ? "Orte" : "Places"} className={styles.places}>
      {places.map(place => <ExploreLink key={place.href} href={place.href}>{place.label} <b>{place.count}</b></ExploreLink>)}
    </nav> : <p className={styles.hint}>{hint}.</p>}
  </div>;
}
