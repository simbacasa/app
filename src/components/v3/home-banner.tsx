"use client";

import { useEffect, useRef, useState } from "react";

const WATER_WIDTH = 192;
const WATER_HEIGHT = 32;
const TAU = Math.PI * 2;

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
      const t = elapsed.current * TAU;
      for (let row = 0; row < WATER_HEIGHT; row++) {
        const y = row / WATER_HEIGHT * TAU;
        for (let col = 0; col < WATER_WIDTH; col++) {
          const x = col / WATER_WIDTH * TAU;
          const ripple = Math.sin(4 * x + 2 * y + t + Math.sin(y - t))
            + Math.sin(7 * x - 3 * y - 2 * t + Math.cos(x + y + t))
            + Math.sin(3 * x + 4 * y + t);
          const light = Math.max(0, 1 - 4.5 * Math.abs(ripple - 0.6));
          const depth = 0.5 + 0.5 * Math.cos(2 * x - y + t);
          const i = (row * WATER_WIDTH + col) * 4;
          frame.data[i] = 15 + 23 * depth + 42 * light;
          frame.data[i + 1] = 57 + 43 * depth + 53 * light;
          frame.data[i + 2] = 77 + 41 * depth + 39 * light;
          frame.data[i + 3] = 255;
        }
      }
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
            <span className="home-banner-lion" />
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
