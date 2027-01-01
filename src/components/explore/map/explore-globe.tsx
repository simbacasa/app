"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { GlobeCanvas } from "@/components/noticeglobe/noticeglobe";
import { ClusterMenu } from "@/components/noticeglobe/cluster-menu";
import { subsolarPoint } from "@/components/noticeglobe/atmosphere";
import { projectVisibleDestination, type View } from "@/components/noticeglobe/projection";
import { ExploreLink, useExploreNavigate } from "../updates";
import type { GlobePlace } from "@/lib/explore-map";
import styles from "./explore-globe.module.css";

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
type Group = { places: GlobePlace[]; count: number; x: number; y: number };

/** Explore's map before a place is chosen: our globe, with how many posts each place has. */
export function ExploreGlobe({ kind, places, de }: { kind: "homes" | "people"; places: GlobePlace[]; de: boolean }) {
  const navigate = useExploreNavigate();
  const stage = useRef<HTMLDivElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const turning = useRef(0);
  const [view, setView] = useState<View>({ lat: 41, lng: 13.405 });
  const [sun, setSun] = useState<View>();
  const [width, setWidth] = useState(360);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<{ places: GlobePlace[]; x: number; y: number; trigger: HTMLElement } | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const [going, setGoing] = useState(false);
  const fail = useCallback(() => setFailed(true), []);
  const arrive = useCallback(() => setReady(true), []);

  useEffect(() => {
    setSun(subsolarPoint(Date.now()));
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    if (stage.current) observer.observe(stage.current);
    return () => { observer.disconnect(); cancelAnimationFrame(turning.current); };
  }, []);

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

  /** Turns to the place and comes closer while its map loads. */
  function visit(place: GlobePlace) {
    setOpen(null);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setGoing(true);
      const from = view, start = performance.now();
      const delta = ((place.lng - from.lng + 540) % 360) - 180;
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / 650), eased = 1 - (1 - t) ** 3;
        setView({ lat: from.lat + (place.lat - from.lat) * eased, lng: from.lng + delta * eased });
        if (t < 1) turning.current = requestAnimationFrame(step);
      };
      turning.current = requestAnimationFrame(step);
    }
    navigate(place.href);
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

  return <div className={styles.frame} data-kind={kind}>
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
          <button type="button" className={styles.pin} title={names} aria-label={`${names}, ${group.count} ${noun(group.count)}`}
            aria-haspopup={others.length ? "listbox" : undefined} aria-expanded={others.length ? Boolean(open?.places.includes(first)) : undefined}
            onClick={event => {
              if (!others.length) visit(first);
              else if (open) setOpen(null);
              else setOpen({ places: [...group.places].sort((a, b) => a.label.localeCompare(b.label)), x: group.x, y: group.y, trigger: event.currentTarget });
            }}>
            {others.length > 0 && <img src={pin} alt="" draggable={false} />}
            <img src={pin} alt="" draggable={false} />
            <b>{group.count}</b>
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
