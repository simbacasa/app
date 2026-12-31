"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { InviteDialog } from "@/components/invite-link";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { useKeptInvitation } from "@/lib/kept-invitation";
import { drawStoryScene, HOMECOMING_DONE, STORY_SCENE_HEIGHT, STORY_SOURCES, STORY_STOPS, type StoryArt } from "@/lib/story-scene";
import { doorWords, TwoWaysIn } from "./story-door";
import styles from "./homepage-story.module.css";

/** Picks up the first title of the page, "A shared idea of home." */
const HEADLINE = "Home is better shared.";

export type AboutReader = "visitor" | "applicant" | "member";

/** The end of the About page: the last stop of the homepage walk, with a way in for each reader. */
export function AboutDoor({ reader, action, needsInvitation }: {
  reader: AboutReader; action: { label: string; href: string; message: string } | null; needsInvitation: boolean;
}) {
  const kept = useKeptInvitation();
  const [inviting, setInviting] = useState(false);
  const inviteButton = useRef<HTMLButtonElement>(null);
  const member = reader === "member";
  // Someone who opened an invitation in this tab goes back to it.
  const invitation = reader === "visitor" ? kept : null;
  const twoWays = needsInvitation && !invitation;
  const { title, lead } = member ? { title: HEADLINE, lead: "Know someone who’d fit right in?" }
    : twoWays ? { title: HEADLINE, lead: "Come in and find your people. There are two ways in." }
    : doorWords({ invited: Boolean(invitation), twoWays, needsInvitation, message: action?.message });

  return (
    <section aria-labelledby="about-door" className={styles.ending}>
      <div className={styles.window}>
        <WindowTitleBar label={member ? "Bring a friend" : "Welcome to SimbaCasa"} className="landing-welcome-title" />
        <div className={styles.arrival}>
          <h2 id="about-door" className={`v6-display text-petrol ${styles.title}`}>{title}</h2>
          {lead && <p className={styles.lead}>{lead}</p>}
          {twoWays && <TwoWaysIn />}
          <div className="flex flex-wrap justify-center gap-3">
            {member ? <>
              <button ref={inviteButton} type="button" aria-haspopup="dialog" onClick={() => setInviting(true)} className="btn btn-primary !min-h-12">Invite a Friend</button>
              <Link href="/explore" className="btn btn-secondary !min-h-12">Explore homes</Link>
            </> : invitation ? <Link href={`/join/${encodeURIComponent(invitation)}#door`} prefetch={false} className="btn btn-primary !min-h-12">Apply to join</Link>
              : action && <Link href={action.href} prefetch={false} className="btn btn-primary !min-h-12">{twoWays && reader === "visitor" ? "Sign in with Telegram" : action.label}</Link>}
            {twoWays && reader === "visitor" && <Link href="/explore" className="btn btn-secondary !min-h-12">Explore homes</Link>}
          </div>
        </div>
      </div>
      <Homecoming />
      {inviting && <InviteDialog onClose={() => {
        setInviting(false);
        requestAnimationFrame(() => inviteButton.current?.focus({ preventScroll: true }));
      }} />}
    </section>
  );
}

/** A lion brings the key home, once, when at least half of the street can be seen. Nothing else on the page moves. */
function Homecoming() {
  const strip = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const container = strip.current, element = canvas.current, context = element?.getContext("2d");
    if (!container || !element || !context) return;
    const art = {} as StoryArt, still = matchMedia("(prefers-reduced-motion: reduce)");
    let ready = false, stopped = false, seen = false, time = still.matches ? HOMECOMING_DONE : 0, last = 0, request = 0;
    function paint() {
      if (!ready || !container || !element || !context) return;
      // Whole screen pixels per drawn pixel, as in the walk.
      const width = container.clientWidth, zoom = Math.round((width < 700 ? 1.5 : 2) * devicePixelRatio), scale = zoom / devicePixelRatio;
      const view = Math.ceil(width / scale);
      if (element.width !== view * zoom || element.height !== STORY_SCENE_HEIGHT * zoom) {
        element.width = view * zoom;
        element.height = STORY_SCENE_HEIGHT * zoom;
        element.style.width = `${view * scale}px`;
        container.style.height = `${STORY_SCENE_HEIGHT * scale + 4}px`;
      }
      drawStoryScene(context, art, view, zoom, { x: STORY_STOPS.door, moving: false, right: true, stride: 0, rest: 9, there: 0, time: 0, homecoming: time });
    }
    function tick(now: number) {
      request = 0;
      if (last) time += Math.min(0.1, (now - last) / 1000);
      last = now;
      paint();
      run();
    }
    // It pauses out of sight and carries on where it was. It never starts again from the beginning.
    function run() {
      if (still.matches) time = Math.max(time, HOMECOMING_DONE);
      if (ready && seen && !still.matches && !stopped) request ||= requestAnimationFrame(tick);
      else { cancelAnimationFrame(request); request = last = 0; paint(); }
    }
    const size = new ResizeObserver(paint);
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      Promise.all(Object.entries(STORY_SOURCES).map(([name, src]) => {
        const image = new window.Image();
        image.src = src;
        art[name as keyof StoryArt] = image;
        return image.decode();
      })).then(() => { if (!stopped) { ready = true; paint(); run(); } }, () => { container.hidden = true; });
    }, { rootMargin: "800px" });
    const sight = new IntersectionObserver(([entry]) => { seen = entry.intersectionRatio >= 0.5; run(); }, { threshold: 0.5 });
    near.observe(container);
    sight.observe(container);
    size.observe(container);
    still.addEventListener("change", run);
    return () => { stopped = true; cancelAnimationFrame(request); near.disconnect(); sight.disconnect(); size.disconnect(); still.removeEventListener("change", run); };
  }, []);

  return <div ref={strip} className={styles.street}><canvas ref={canvas} aria-hidden="true" className={styles.canvas} /></div>;
}
