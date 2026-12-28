"use client";

import { useEffect, useRef } from "react";

const pixelSize = 2;

/** Plays a lion scene once up to `until` seconds and rests there. A later `until` plays on from that point. */
export function PixelScene({ draw, until, height, minWidth, className }: {
  draw: (context: CanvasRenderingContext2D, lion: HTMLImageElement, width: number, time: number) => void;
  until: number;
  height: number;
  minWidth: number;
  className?: string;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const played = useRef(0);

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!frame.current || !canvas.current || !context) return;
    const container = frame.current, element = canvas.current;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const lion = new Image();
    let request = 0;
    let previous: number | undefined;

    function paint() {
      if (context && lion.naturalWidth) draw(context, lion, element.width, played.current);
    }
    function settle() {
      cancelAnimationFrame(request);
      played.current = until;
      paint();
    }
    function tick(now: number) {
      played.current = Math.min(until, played.current + (now - (previous ?? now)) / 1000);
      previous = now;
      paint();
      if (played.current < until) request = requestAnimationFrame(tick);
    }
    function stopMotion(event: MediaQueryListEvent) {
      if (event.matches) settle();
    }

    // Whole screen pixels per drawn pixel at every width, so the lion never looks squashed.
    const size = new ResizeObserver(() => {
      const width = Math.max(minWidth, Math.floor(container.clientWidth / pixelSize));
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
  }, [draw, until, minWidth]);

  return <div ref={frame} className={className} aria-hidden="true">
    <canvas ref={canvas} width={minWidth} height={height}
      className="mx-auto block [image-rendering:pixelated]"
      style={{ width: minWidth * pixelSize, height: height * pixelSize }} />
  </div>;
}
