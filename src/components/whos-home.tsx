"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { startWhosHome, STREET_HEIGHT } from "@/lib/whos-home";
import { ROOM_HEIGHT } from "@/lib/whos-home-rooms";
import styles from "./whos-home.module.css";

const doorNames = ["first", "second", "golden", "last"];

/** A small surprise for members below the globe and at the end of Explore. Nothing explains it: whoever taps the sleeping lion finds out. */
export function WhosHome() {
  const strip = useRef<HTMLDivElement>(null), street = useRef<HTMLCanvasElement>(null), lion = useRef<HTMLButtonElement>(null);
  const doors = useRef<(HTMLButtonElement | null)[]>([]), door = useRef(0);
  const view = useRef<HTMLButtonElement>(null), inside = useRef<HTMLCanvasElement>(null), close = useRef<HTMLButtonElement>(null);
  const play = useRef<ReturnType<typeof startWhosHome>>(null);
  const [awake, setAwake] = useState(false);
  const [line, setLine] = useState("");
  const [room, setRoom] = useState<{ title: string; from: { x: number; y: number } } | null>(null);

  useEffect(() => {
    if (!strip.current || !street.current || !lion.current || !view.current || !inside.current) return;
    const started = startWhosHome({
      strip: strip.current, street: street.current, lion: lion.current, view: view.current, inside: inside.current,
      doors: doors.current.filter(button => button !== null),
    }, {
      awake: () => { setAwake(true); setLine("Who's home?"); },
      enter: ({ title }, from) => {
        // The window is centred, so its left edge moves with the width of the strip.
        const wide = strip.current?.clientWidth ?? 0, edge = (wide - Math.min(wide - 12, 544)) / 2;
        setRoom({ title, from: { x: from.x - edge, y: from.y } });
      },
      everyoneHome: sunday => setLine(sunday ? "Nearly everyone's home." : "Everyone's home."),
    });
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

  function leave() {
    play.current?.leave();
    setRoom(null);
    doors.current[door.current]?.focus({ preventScroll: true });
  }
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
      <button ref={lion} type="button" className={styles.lion} hidden={awake} aria-label="Wake the lion" onClick={() => play.current?.wake()} />
      {doorNames.map((name, i) => <button key={name} ref={button => { doors.current[i] = button; }} type="button" className={styles.door}
        hidden={!awake} tabIndex={room ? -1 : undefined} aria-label={`Knock on the ${name} door`}
        onClick={() => { door.current = i; play.current?.visit(i); }} />)}
      <div className={styles.window} hidden={!room} role="dialog" aria-label={room?.title} onKeyDown={keys}
        style={room ? { "--from-x": `${room.from.x}px`, "--from-y": `${room.from.y}px` } as React.CSSProperties : undefined}>
        <WindowTitleBar label={room?.title} className={styles.bar}
          action={<button ref={close} type="button" className={styles.close} aria-label="Back to the street" onClick={leave}>X</button>} />
        <button ref={view} type="button" className={styles.view} aria-label="See what happens" onClick={() => play.current?.tap()}>
          <canvas ref={inside} width={ROOM_HEIGHT * 2} height={ROOM_HEIGHT} aria-hidden="true" />
        </button>
      </div>
    </div>
  </section>;
}
