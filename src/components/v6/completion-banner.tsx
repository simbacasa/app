"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Mascot } from "@/components/brand/mascot";
import { paintBannerWater, WATER_WIDTH, WATER_HEIGHT } from "@/lib/banner-water";

export type CompletionScene = "offer" | "search" | "connection" | "welcome" | "membership";

const wording = {
  offer: "Out into the world!",
  search: "Out into the world!",
  connection: "Mi casa, su casa!",
  welcome: "Make yourself at home!",
  membership: "A little louder together!",
};

export function CompletionBanner({ scene, play = false, approvalStamp, previewTitle, locale = "en" }: {
  scene: CompletionScene;
  play?: boolean;
  approvalStamp?: number;
  previewTitle?: ReactNode;
  locale?: "en" | "de";
}) {
  const headline = locale === "de" && scene === "membership" ? "Zusammen ein bisschen lauter!"
    : locale === "de" && scene === "welcome" ? "Fühl dich wie zu Hause!" : wording[scene];
  const titleArtwork = process.env.NODE_ENV === "development" ? previewTitle : null;
  const water = useRef<HTMLCanvasElement>(null);
  const [freshSubmission, setFreshSubmission] = useState(false);

  useEffect(() => {
    if (scene !== "welcome" || !approvalStamp) return;
    try {
      const key = "simbacasa:welcome-seen";
      if (localStorage.getItem(key) !== String(approvalStamp)) {
        localStorage.setItem(key, String(approvalStamp));
        setFreshSubmission(true);
      }
    } catch { /* The same welcome is available without animation. */ }
  }, [scene, approvalStamp]);

  const waterAtmosphere = scene === "welcome" ? "pastel-sky"
    : scene === "connection" ? "pastel-peach" : "pastel-gold";
  const animate = play || freshSubmission;
  useEffect(() => {
    const context = water.current?.getContext("2d", { alpha: false });
    if (!context) return;
    const frame = context.createImageData(WATER_WIDTH, WATER_HEIGHT);
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const start = performance.now();
    function draw(delta: number) {
      paintBannerWater(frame, delta / 30_000, waterAtmosphere);
      context!.putImageData(frame, 0, 0);
    }
    draw(0);
    if (!animate || preference.matches) return;
    const timer = window.setInterval(() => {
      const elapsed = Math.min(performance.now() - start, 2400);
      if (preference.matches || elapsed === 2400) window.clearInterval(timer);
      if (!preference.matches) draw(elapsed);
    }, 84);
    return () => window.clearInterval(timer);
  }, [animate, waterAtmosphere]);

  const notice = scene === "offer" || scene === "search";
  return (
    <div className="completion-banner" data-scene={scene} data-play={animate}>
      <p className="completion-banner-title">
        {titleArtwork ? <><span className="sr-only">{headline}</span>{titleArtwork}</> : headline}
      </p>
      <canvas ref={water} className="completion-water" width={WATER_WIDTH} height={WATER_HEIGHT} aria-hidden="true" />
      <div className="completion-hills" aria-hidden="true" />
      <div className="completion-stage" aria-hidden="true">
        {scene === "membership" ? <MembershipThankYou play={animate} /> : scene === "connection" ? <>
          <House side="left" /><span className="completion-path" /><House side="right" />
          <Mascot className="completion-sitting" pose="sit" rays="soft" />
        </> : <>
          <span className="completion-runner"><Mascot pose="stand" rays={notice ? "full" : "soft"} />{notice && <span className="completion-carried" />}</span>
          {notice ? (
            <div className="completion-board">
              <svg viewBox="0 0 42 32" shapeRendering="crispEdges">
                <path fill="#014e4c" d="M0 0h42v27H0zM5 27h4v5H5zM33 27h4v5h-4z" />
                <path className="completion-board-paper" d="M2 2h38v23H2z" />
                <g className="completion-note">
                  <path fill="#faf6ef" d="M11 5h20v17H11z" />
                  <path fill="#014e4c" d={scene === "offer" ? "M21 7l7 6h-2v6h-4v-4h-3v4h-4v-6h-1z" : "M15 8h7v2h2v7h-3v2h-6v-2h-2v-7h2zm1 3v5h5v-5zm6 6h3v2h2v3h-3v-2h-2z"} />
                </g>
              </svg>
              <span className="completion-note completion-pushpin" />
            </div>
          ) : <House side="right" open={scene === "welcome"} />}
        </>}
      </div>
    </div>
  );
}

export function MembershipThankYou({ play, className = "completion-thank-you" }: { play: boolean; className?: string }) {
  const poster = "/brand/membership/thank-you.png";
  const [showVideo, setShowVideo] = useState(false);

  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    setShowVideo(play && !preference.matches);
    const stopForReducedMotion = () => {
      if (preference.matches) setShowVideo(false);
    };
    preference.addEventListener("change", stopForReducedMotion);
    return () => preference.removeEventListener("change", stopForReducedMotion);
  }, [play]);

  // Keep the video mounted at its natural end so the last pose stays visible.
  return play && showVideo
    ? <video className={className} src="/brand/membership/thank-you.webm" poster={poster}
      width={512} height={512} autoPlay muted playsInline onError={() => setShowVideo(false)} />
    : <Image className={className} src={poster} alt="" width={512} height={512} unoptimized />;
}

function House({ side, open = false }: { side: "left" | "right"; open?: boolean }) {
  return (
    <svg className={`completion-house completion-house-${side}`} viewBox="0 0 30 28" shapeRendering="crispEdges">
      <path fill="#014e4c" d="M12 0h6v3h4v3h4v4h4v4h-4v14H4V14H0v-4h4V6h4V3h4z" />
      <path fill="#ad8959" d="M13 2h4v3h4v3h4v4H5V8h4V5h4z" />
      <path fill="#faf6ef" d="M6 14h18v12H6z" />
      <path fill="#014e4c" d="M13 19h4v7h-4z" />
      {open && <path className="completion-open-door" fill="#efb33c" d="M13 19h2v7h-2zM12 25h1v2h-1z" />}
      <path className="completion-windows" d="M8 16h4v4H8zM18 16h4v4h-4z" />
    </svg>
  );
}

export function CompletionBody({ headline, children, actions, primaryHeading = false }: { headline: string; children: ReactNode; actions: ReactNode; primaryHeading?: boolean }) {
  const Heading = primaryHeading ? "h1" : "h2";
  return <div className="space-y-3 px-4 py-4 text-center sm:px-6">
    <Heading className="v6-h2 text-petrol" aria-live="polite">{headline}</Heading>
    <div className="mx-auto max-w-[42ch] space-y-2 text-sm text-ink-muted">{children}</div>
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">{actions}</div>
  </div>;
}
