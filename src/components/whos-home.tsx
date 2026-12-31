"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { startWhosHome, STREET_HEIGHT } from "@/lib/whos-home";
import { ROOM_HEIGHT } from "@/lib/whos-home-rooms";
import styles from "./whos-home.module.css";

const wokenKey = "simbacasa-lion-woken";
const doorNames = ["first", "second", "third", "last"];

/** A small surprise for members below the globe and at the end of Explore. Nothing explains it: whoever taps the street finds out. */
export function WhosHome() {
  const strip = useRef<HTMLDivElement>(null), street = useRef<HTMLCanvasElement>(null);
  const doors = useRef<(HTMLButtonElement | null)[]>([]), door = useRef(0);
  const frame = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLButtonElement>(null), inside = useRef<HTMLCanvasElement>(null), close = useRef<HTMLButtonElement>(null);
  const play = useRef<ReturnType<typeof startWhosHome>>(null);
  const [awake, setAwake] = useState(false);
  const [asking, setAsking] = useState(false);
  const [line, setLine] = useState("");
  const [room, setRoom] = useState<{ title: string; from: { x: number; y: number } } | null>(null);

  useEffect(() => {
    if (!strip.current || !street.current || !view.current || !inside.current) return;
    let woken = false;
    try { woken = localStorage.getItem(wokenKey) !== null; } catch { /* Storage is optional. */ }
    const started = startWhosHome({
      strip: strip.current, street: street.current, view: view.current, inside: inside.current,
      doors: doors.current.filter(button => button !== null),
    }, {
      ask: setAsking,
      awake: () => {
        setAwake(true); setAsking(false); setLine("Who's home?");
        try { localStorage.setItem(wokenKey, "yes"); } catch { /* Then it asks again next time. */ }
      },
      enter: ({ title }, from) => {
        // The window is centred, so its left edge moves with the width of the strip.
        const wide = strip.current?.clientWidth ?? 0, edge = (wide - Math.min(wide - 12, 544)) / 2;
        setRoom({ title, from: { x: from.x - edge, y: from.y } });
      },
      everyoneHome: () => setLine("Everyone's home."),
    }, woken);
    play.current = started;
    return () => started.stop();
  }, []);

  useLayoutEffect(() => {
    if (awake) doors.current[0]?.focus({ preventScroll: true });
  }, [awake]);
  useLayoutEffect(() => {
    if (!room) return;
    play.current?.measureRoom();
    close.current?.focus({ preventScroll: true });
  }, [room]);

  // After a tap beside the window the focus stays with whatever was tapped.
  const leave = useCallback((focusDoor = true) => {
    play.current?.leave();
    setRoom(null);
    if (focusDoor) doors.current[door.current]?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!room) return;
    // iPhones send no click for a tap on plain paper, so this follows the finger. Scrolling isn't a tap.
    let start: { x: number; y: number } | null = null;
    function down(event: PointerEvent) {
      const outside = event.target instanceof Node && !frame.current?.contains(event.target);
      start = outside ? { x: event.clientX, y: event.clientY } : null;
    }
    function up(event: PointerEvent) {
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 10) leave(false);
      start = null;
    }
    document.addEventListener("pointerdown", down);
    document.addEventListener("pointerup", up);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("pointerup", up);
    };
  }, [room, leave]);
  function keys(event: React.KeyboardEvent) {
    if (event.key === "Escape") { event.preventDefault(); leave(); }
    if (event.key === "Tab") {
      event.preventDefault();
      (document.activeElement === close.current ? view.current : close.current)?.focus();
    }
  }

  return <section className={styles.home} lang="en" aria-label="A little street">
    <p className={`v6-h2 text-petrol ${styles.line}`} aria-live="polite">{line && <span key={line}>{line}</span>}</p>
    <div ref={strip} className={styles.strip}>
      <canvas ref={street} width={195} height={STREET_HEIGHT} aria-hidden="true" />
      {/* A tap anywhere on the street wakes the lion. After that the doors can be chosen. */}
      <button type="button" className={styles.lion} hidden={awake} aria-label="Wake the lion" onClick={() => play.current?.wake()} />
      {asking && <span className={`font-retro ${styles.bubble}`} aria-hidden="true">Wake me up?</span>}
      {doorNames.map((name, i) => <button key={name} ref={button => { doors.current[i] = button; }} type="button" className={styles.door}
        hidden={!awake} tabIndex={room ? -1 : undefined} aria-label={`Knock on the ${name} door`}
        onClick={() => { door.current = i; play.current?.visit(i); }} />)}
      <div ref={frame} className={styles.window} hidden={!room} role="dialog" aria-label={room?.title} onKeyDown={keys}
        style={room ? { "--from-x": `${room.from.x}px`, "--from-y": `${room.from.y}px` } as React.CSSProperties : undefined}>
        {/* The whole bar closes the room, not only the X. */}
        <div className={styles.bar} onClick={() => leave()}>
          <WindowTitleBar label={room?.title} className={styles.title}
            action={<button ref={close} type="button" className={styles.close} aria-label="Back to the street">X</button>} />
        </div>
        <button ref={view} type="button" className={styles.view} aria-label="See what happens" onClick={() => play.current?.tap()}>
          <canvas ref={inside} width={ROOM_HEIGHT * 2} height={ROOM_HEIGHT} aria-hidden="true" />
        </button>
      </div>
    </div>
  </section>;
}
