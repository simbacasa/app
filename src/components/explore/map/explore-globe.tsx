"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { useRouter } from "next/navigation";
import { GlobeCanvas } from "@/components/noticeglobe/noticeglobe";
import { ClusterMenu } from "@/components/noticeglobe/cluster-menu";
import { PinLabel } from "@/components/noticeglobe/pin-label";
import { subsolarPoint } from "@/components/noticeglobe/atmosphere";
import { projectVisibleDestination, type View } from "@/components/noticeglobe/projection";
import { ExploreLink, useExploreNavigate } from "../updates";
import type { GlobePlace } from "@/lib/explore-map";
import { arrivedFrom, endCrossing, globeView, keepGlobeView, leaveForMap, warmCity, warmMap } from "./crossing";
import crossing from "./crossing.module.css";
import styles from "./explore-globe.module.css";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
type Group = { places: GlobePlace[]; count: number; x: number; y: number };

/** Explore's map before a place is chosen: our globe, with how many posts each place has. */
export function ExploreGlobe({ kind, places, de }: { kind: "homes" | "people"; places: GlobePlace[]; de: boolean }) {
  const navigate = useExploreNavigate();
  const router = useRouter();
  /** Zoomed out from a city: the globe comes from close by, turned to it. */
  const [fromMap] = useState(() => arrivedFrom("globe") !== null);
  const stage = useRef<HTMLDivElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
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

  const turn = (dx: number, dy: number) => {
    cancelAnimationFrame(turning.current);
    setOpen(null);
    setView(now => ({ lng: (now.lng + dx) % 360, lat: clamp(now.lat + dy, -85, 85) }));
  };
  function drag(event: PointerEvent) {
    if (!last.current) return;
    const dx = event.clientX - last.current.x, dy = event.clientY - last.current.y;
    last.current = { x: event.clientX, y: event.clientY };
    turn(-dx * 115 / width, dy * 115 / width);
  }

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
    const from = view, start = performance.now();
    const delta = ((place.lng - from.lng + 540) % 360) - 180;
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 320)), eased = 1 - (1 - t) ** 3;
      setView({ lat: from.lat + (place.lat - from.lat) * eased, lng: from.lng + delta * eased });
      if (t < 1) turning.current = requestAnimationFrame(step);
      else leave();
    };
    turning.current = requestAnimationFrame(step);
  }

  // Places too close for a pin each share one.
  const groups: Group[] = [];
  for (const place of places) {
    const point = projectVisibleDestination(place.lat, place.lng, view);
    if (!point) continue;
    const near = groups.find(group => Math.hypot(group.x - point.x, group.y - point.y) * width < 34);
    if (near) { near.places.push(place); near.count += place.count; }
    else groups.push({ places: [place], count: place.count, x: point.x, y: point.y });
  }
  const pin = `/brand-lab/noticeglobe/pin-${kind === "homes" ? "home.png" : "search.png?v=approved-mane"}`;
  const noun = (count: number) => kind === "homes" ? (de ? (count === 1 ? "Angebot" : "Angebote") : (count === 1 ? "home" : "homes"))
    : (de ? (count === 1 ? "Gesuch" : "Gesuche") : (count === 1 ? "seeker" : "seekers"));

  return <div className={`${styles.frame} ${going ? crossing.leaving : ""} ${fromMap ? crossing.arrived : ""}`} data-kind={kind}>
    {!failed && <div ref={stage} role="region" tabIndex={0} className={styles.stage} data-going={going || undefined}
      aria-label={de ? "Globus mit Pfeiltasten drehen" : "Globe. Use arrow keys to rotate."}
      onPointerDown={event => {
        if ((event.target as HTMLElement).closest("button, [role=listbox]") || (event.pointerType === "mouse" && event.button !== 0)) return;
        setOpen(null);
        last.current = { x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={drag} onPointerUp={() => { last.current = null; }} onPointerCancel={() => { last.current = null; }}
      onKeyDown={event => {
        const by = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] }[event.key];
        if (!by || event.target !== stage.current) return;
        event.preventDefault();
        turn(by[0], by[1]);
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
            {!open && <PinLabel names={group.places.map(place => place.label)} de={de} x={group.x * width} stageWidth={width} below={group.y < .15} className={styles.label} />}
          </button>
        </div>;
      })}
      {open && <ClusterMenu id="explore-globe-places" stage={stage} stageWidth={width} anchor={open} label={de ? "Reiseziele" : "Destinations"}
        options={open.places.map(place => place.label)} onClose={close} onSelect={index => visit(open.places[index])} />}
    </div>}
    {failed ? <nav aria-label={de ? "Orte" : "Places"} className={styles.places}>
      {places.map(place => <ExploreLink key={place.href} href={place.href}>{place.label} <b>{place.count}</b></ExploreLink>)}
    </nav> : <p className={styles.hint}>{kind === "homes" ? (de ? "Wähle einen Ort und sieh seine Angebote." : "Pick a place to see its homes.")
      : (de ? "Wähle einen Ort und sieh, wer dort sucht." : "Pick a place to see who’s looking there.")}</p>}
  </div>;
}
