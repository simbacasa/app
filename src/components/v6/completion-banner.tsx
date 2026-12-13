"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { paintBannerWater, WATER_WIDTH, WATER_HEIGHT } from "@/lib/banner-water";

export type CompletionScene = "onboarding" | "offer" | "search" | "connection";

const wording = {
  onboarding: "Over to us!",
  offer: "Out into the world!",
  search: "Out into the world!",
  connection: "Mi casa, su casa!",
};

export const onboardingCelebrationKey = "simbacasa:onboarding-submitted";

export function CompletionBanner({ scene, play = false }: { scene: CompletionScene; play?: boolean }) {
  const water = useRef<HTMLCanvasElement>(null);
  const [freshSubmission, setFreshSubmission] = useState(false);

  useEffect(() => {
    if (scene !== "onboarding") return;
    try {
      const submittedAt = Number(sessionStorage.getItem(onboardingCelebrationKey));
      sessionStorage.removeItem(onboardingCelebrationKey);
      if (submittedAt > 0 && Date.now() - submittedAt < 15_000) setFreshSubmission(true);
    } catch { /* The static scene is also a complete confirmation. */ }
  }, [scene]);

  const atmosphere = scene === "onboarding" ? "teal" : scene === "connection" ? "terracotta" : "gold";
  const animate = play || freshSubmission;
  useEffect(() => {
    const context = water.current?.getContext("2d", { alpha: false });
    if (!context) return;
    const frame = context.createImageData(WATER_WIDTH, WATER_HEIGHT);
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const start = performance.now();
    function draw(delta: number) {
      paintBannerWater(frame, delta / 30_000, atmosphere);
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
  }, [animate, atmosphere]);

  const notice = scene === "offer" || scene === "search";
  return (
    <div className="completion-banner" data-atmosphere={atmosphere} data-scene={scene} data-play={animate}>
      <p className="completion-banner-title">{wording[scene]}</p>
      <canvas ref={water} className="completion-water" width={WATER_WIDTH} height={WATER_HEIGHT} aria-hidden="true" />
      <div className="completion-hills" aria-hidden="true" />
      <div className="completion-stage" aria-hidden="true">
        {scene === "connection" ? <>
          <House side="left" /><span className="completion-path" /><House side="right" />
        </> : <>
          <span className="completion-runner"><span className="completion-lion" />{notice && <span className="completion-carried" />}</span>
          {notice ? (
            <div className="completion-board">
              <svg viewBox="0 0 42 32" shapeRendering="crispEdges">
                <path fill="#014e4c" d="M0 0h42v27H0zM5 27h4v5H5zM33 27h4v5h-4z" />
                <path fill="#ad8959" d="M2 2h38v23H2z" />
                <g className="completion-note">
                  <path fill="#faf6ef" d="M11 5h20v17H11z" />
                  <path fill="#014e4c" d={scene === "offer" ? "M21 7l7 6h-2v6h-4v-4h-3v4h-4v-6h-1z" : "M15 8h7v2h2v7h-3v2h-6v-2h-2v-7h2zm1 3v5h5v-5zm6 6h3v2h2v3h-3v-2h-2z"} />
                </g>
              </svg>
              <span className="completion-note completion-pushpin" />
            </div>
          ) : <House side="right" />}
        </>}
      </div>
    </div>
  );
}

function House({ side }: { side: "left" | "right" }) {
  return (
    <svg className={`completion-house completion-house-${side}`} viewBox="0 0 30 28" shapeRendering="crispEdges">
      <path fill="#014e4c" d="M12 0h6v3h4v3h4v4h4v4h-4v14H4V14H0v-4h4V6h4V3h4z" />
      <path fill="#ad8959" d="M13 2h4v3h4v3h4v4H5V8h4V5h4z" />
      <path fill="#faf6ef" d="M6 14h18v12H6z" />
      <path fill="#014e4c" d="M13 19h4v7h-4z" />
      <path className="completion-windows" d="M8 16h4v4H8zM18 16h4v4h-4z" />
    </svg>
  );
}

export function CompletionBody({ headline, children, actions }: { headline: string; children: ReactNode; actions: ReactNode }) {
  return <div className="space-y-3 px-4 py-4 text-center sm:px-6">
    <h2 className="v6-h2 text-petrol" aria-live="polite">{headline}</h2>
    <div className="mx-auto max-w-[42ch] space-y-2 text-sm text-ink-muted">{children}</div>
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">{actions}</div>
  </div>;
}
