"use client";

import { useEffect, useRef } from "react";
import { drawSupportScene, SUPPORT_SCENE_DURATION, SUPPORT_SCENE_HEIGHT, SUPPORT_SCENE_MIN_WIDTH } from "@/lib/support-scene";

const pixelSize = 2;

/** Plays once and rests on the lit house. */
export function SupportScene({ className }: { className?: string }) {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!frame.current || !canvas.current || !context) return;
    const container = frame.current, element = canvas.current;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const lion = new Image();
    let request = 0;
    let start: number | undefined;
    let elapsed = 0;

    function paint() {
      if (context && lion.naturalWidth) drawSupportScene(context, lion, element.width, elapsed);
    }
    function settle() {
      cancelAnimationFrame(request);
      elapsed = SUPPORT_SCENE_DURATION;
      paint();
    }
    function tick(now: number) {
      start ??= now;
      elapsed = Math.min(SUPPORT_SCENE_DURATION, (now - start) / 1000);
      paint();
      if (elapsed < SUPPORT_SCENE_DURATION) request = requestAnimationFrame(tick);
    }
    function stopMotion(event: MediaQueryListEvent) {
      if (event.matches) settle();
    }

    // Whole screen pixels per drawn pixel at every width, so the lion never looks squashed.
    const size = new ResizeObserver(() => {
      const width = Math.max(SUPPORT_SCENE_MIN_WIDTH, Math.floor(container.clientWidth / pixelSize));
      if (element.width === width) return;
      element.width = width;
      element.style.width = `${width * pixelSize}px`;
      paint();
    });
    size.observe(container);
    motion.addEventListener("change", stopMotion);
    lion.onload = () => {
      if (motion.matches) settle();
      else request = requestAnimationFrame(tick);
    };
    lion.src = "/brand/publishing/lion-sprites.png";

    return () => {
      cancelAnimationFrame(request);
      size.disconnect();
      motion.removeEventListener("change", stopMotion);
      lion.onload = null;
    };
  }, []);

  return <div ref={frame} className={className} aria-hidden="true">
    <canvas ref={canvas} width={SUPPORT_SCENE_MIN_WIDTH} height={SUPPORT_SCENE_HEIGHT}
      className="mx-auto block [image-rendering:pixelated]"
      style={{ width: SUPPORT_SCENE_MIN_WIDTH * pixelSize, height: SUPPORT_SCENE_HEIGHT * pixelSize }} />
  </div>;
}
