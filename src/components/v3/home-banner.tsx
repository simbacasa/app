"use client";

import { useEffect, useRef, useState } from "react";

import { Mascot } from "@/components/brand/mascot";
import { paintBannerWater, WATER_WIDTH, WATER_HEIGHT } from "@/lib/banner-water";

export function HomeBanner() {
  const banner = useRef<HTMLDivElement>(null);
  const water = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [motion, setMotion] = useState(false);
  const elapsed = useRef(0);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setMotion(!preference.matches && !document.hidden);
    sync();
    preference.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    if (banner.current) observer.observe(banner.current);
    return () => {
      observer.disconnect();
      preference.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  const running = motion && visible && !paused;
  useEffect(() => {
    const surface = water.current?.getContext("2d", { alpha: false });
    if (!surface) return;
    const frame = surface.createImageData(WATER_WIDTH, WATER_HEIGHT);
    let last = performance.now();

    function draw(delta: number) {
      elapsed.current = (elapsed.current + delta / 30_000) % 1;
      paintBannerWater(frame, elapsed.current, "pastel-turquoise");
      surface?.putImageData(frame, 0, 0);
    }

    draw(0);
    if (!running) return;
    const timer = window.setInterval(() => {
      const now = performance.now();
      draw(now - last);
      last = now;
    }, 84);
    return () => window.clearInterval(timer);
  }, [running]);

  return (
    <div ref={banner} className="home-banner" data-running={running}>
      <canvas ref={water} className="home-banner-water" width={WATER_WIDTH} height={WATER_HEIGHT} aria-hidden="true" />
      <div className="home-banner-track" aria-hidden="true">
        {Array.from({ length: 8 }, (_, index) => (
          <span className="home-banner-pair" key={index}>
            <span className="home-banner-word">SIMBACASA</span>
            <Mascot className="home-banner-lion" pose="run" facing="left" rays="full" />
          </span>
        ))}
      </div>
      <button type="button" className="home-banner-toggle" onClick={() => setPaused(!paused)}
        aria-label={paused ? "Play banner animation" : "Pause banner animation"}>
        <span aria-hidden="true">{paused ? "▶" : "Ⅱ"}</span>
      </button>
    </div>
  );
}
