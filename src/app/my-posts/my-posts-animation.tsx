"use client";

import { useEffect, useRef, useState } from "react";
import { drawPostScene, sceneHeight } from "./post-scenes";
import styles from "./my-posts-scene.module.css";

const framesPerSecond = 24;
const stillTime = { offer: 6.8, search: 8.85, experience: 8 };

export function MyPostsAnimation({ kind, compact }: { kind: keyof typeof stillTime; compact: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const lion = new Image();
    let visible = false;
    let frame = 0;
    let last = 0;
    let lastPaint = 0;

    function paint(time: number) {
      if (!element || !context || !lion.naturalWidth) return;
      drawPostScene(context, kind, element.width, time, lion);
    }

    function play(now: number) {
      if (last) elapsed.current += Math.min((now - last) / 1000, 0.1);
      last = now;
      if (now - lastPaint >= 1000 / framesPerSecond) {
        paint(elapsed.current);
        lastPaint = now;
      }
      frame = requestAnimationFrame(play);
    }

    function sync() {
      cancelAnimationFrame(frame);
      last = 0;
      lastPaint = 0;
      paint(motion.matches ? stillTime[kind] : elapsed.current);
      if (visible && !document.hidden && !paused && !motion.matches) {
        frame = requestAnimationFrame(play);
      }
    }

    function resize() {
      if (!element) return;
      const { width, height } = element.getBoundingClientRect();
      if (width <= 0 || height <= 0) return;
      const pixels = Math.max(200, Math.round(width / height * sceneHeight));
      if (element.width !== pixels) element.width = pixels;
      paint(motion.matches ? stillTime[kind] : elapsed.current);
    }

    const size = new ResizeObserver(resize);
    size.observe(element);
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    viewport.observe(element);
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    lion.onload = sync;
    lion.src = "/brand/mascot/lion-approved.png";
    resize();

    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      viewport.disconnect();
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      lion.onload = null;
    };
  }, [kind, paused]);

  return (
    <div className={`${styles.scene} ${compact ? styles.compact : ""}`}>
      <canvas ref={canvas} width={240} height={sceneHeight} className={styles.canvas} aria-hidden="true" />
      <button type="button" className={styles.motion}
        aria-label={paused ? "Play animation" : "Pause animation"} onClick={() => setPaused(!paused)}>
        <span aria-hidden="true" className={styles.motionIcon}>{paused ? "▶" : "Ⅱ"}</span>
      </button>
    </div>
  );
}
