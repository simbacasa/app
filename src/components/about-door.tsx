"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { InviteDialog } from "@/components/invite-link";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { useKeptInvitation } from "@/lib/kept-invitation";
import { drawStoryScene, STORY_SCENE_HEIGHT, STORY_SOURCES, STORY_STOPS, type StoryArt } from "@/lib/story-scene";
import { doorWords, TwoWaysIn } from "./story-door";
import styles from "./homepage-story.module.css";

export type AboutReader = "visitor" | "applicant" | "member";

/** The end of the About page: the last stop of the homepage walk, standing still, with a way in for each reader. */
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
  const { title, lead } = member ? { title: "You’re already home.", lead: "Know someone who’d feel at home here too?" }
    : doorWords({ invited: Boolean(invitation), twoWays, needsInvitation, message: action?.message });

  return (
    <section aria-labelledby="about-door" className={styles.ending}>
      <div className={styles.window}>
        <WindowTitleBar label="Welcome to SimbaCasa" className="landing-welcome-title" />
        <div className={styles.arrival}>
          <h2 id="about-door" className={`v6-display text-petrol ${styles.title}`}>{title}</h2>
          {twoWays ? <TwoWaysIn /> : lead && <p className={styles.lead}>{lead}</p>}
          <div className="flex flex-wrap justify-center gap-3">
            {member ? <>
              <button ref={inviteButton} type="button" aria-haspopup="dialog" onClick={() => setInviting(true)} className="btn btn-primary !min-h-12">Invite a friend</button>
              <Link href="/explore" className="btn btn-secondary !min-h-12">Explore homes</Link>
            </> : invitation ? <Link href={`/join/${encodeURIComponent(invitation)}#door`} prefetch={false} className="btn btn-primary !min-h-12">Apply to join</Link>
              : action && <Link href={action.href} prefetch={false} className="btn btn-primary !min-h-12">{twoWays && reader === "visitor" ? "Sign in with Telegram" : action.label}</Link>}
          </div>
        </div>
      </div>
      <StreetAtDusk present={member || invitation ? "key" : "letter"} />
      {inviting && <InviteDialog onClose={() => {
        setInviting(false);
        requestAnimationFrame(() => inviteButton.current?.focus({ preventScroll: true }));
      }} />}
    </section>
  );
}

/** The lion has arrived at the house. Members and invited guests have the key, everyone else an invitation. */
function StreetAtDusk({ present }: { present: "key" | "letter" }) {
  const strip = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const container = strip.current, element = canvas.current, context = element?.getContext("2d");
    if (!container || !element || !context) return;
    const art = {} as StoryArt;
    let ready = false, stopped = false;
    function paint() {
      if (!ready || !container || !element || !context) return;
      // Whole screen pixels per drawn pixel, as in the walk.
      const width = container.clientWidth, zoom = Math.round((width < 700 ? 1.5 : 2) * devicePixelRatio), scale = zoom / devicePixelRatio;
      const view = Math.ceil(width / scale);
      element.width = view * zoom;
      element.height = STORY_SCENE_HEIGHT * zoom;
      element.style.width = `${view * scale}px`;
      container.style.height = `${STORY_SCENE_HEIGHT * scale + 4}px`;
      drawStoryScene(context, art, view, zoom, {
        x: STORY_STOPS.door, moving: false, right: true, stride: 0, rest: 9, there: 9, time: 0,
        invited: present === "key", visitor: present === "letter",
      });
    }
    const size = new ResizeObserver(paint);
    const sight = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      sight.disconnect();
      Promise.all(Object.entries(STORY_SOURCES).map(([name, src]) => {
        const image = new window.Image();
        image.src = src;
        art[name as keyof StoryArt] = image;
        return image.decode();
      })).then(() => { if (!stopped) { ready = true; paint(); } }, () => { container.hidden = true; });
    }, { rootMargin: "800px" });
    sight.observe(container);
    size.observe(container);
    return () => { stopped = true; sight.disconnect(); size.disconnect(); };
  }, [present]);

  return <div ref={strip} className={styles.street}><canvas ref={canvas} aria-hidden="true" className={styles.canvas} /></div>;
}
