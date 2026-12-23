"use client";

import { useEffect, useRef } from "react";
import {
  PUBLISHING_SCENE_DURATION, PUBLISHING_SCENE_HEIGHT, PUBLISHING_SCENE_WIDTH, publishingSceneRenderer,
} from "@/lib/publishing-scene";

function loadSprite(path: string) {
  const sprite = new Image();
  sprite.src = `/brand/publishing/${path}`;
  return sprite.decode().then(() => sprite);
}

export function PublishingCelebration({ kind }: { kind: "offer" | "search" }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const context = canvas.current?.getContext("2d", { alpha: false });
    if (!context) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stopped = false;
    let frame = 0;
    let settle: (() => void) | undefined;

    function stopMotion(event: MediaQueryListEvent) {
      if (event.matches) settle?.();
    }

    motion.addEventListener("change", stopMotion);
    Promise.all([loadSprite("lion-sprites.png"), loadSprite("pushpin.png")]).then(([lion, pin]) => {
      if (stopped) return;
      const draw = publishingSceneRenderer(context, lion, pin, kind);
      settle = () => {
        cancelAnimationFrame(frame);
        draw(PUBLISHING_SCENE_DURATION);
      };
      if (motion.matches) {
        settle();
        return;
      }
      const start = performance.now();
      draw(0);
      function tick(now: number) {
        const elapsed = Math.min(PUBLISHING_SCENE_DURATION, Math.max(0, (now - start) / 1000));
        draw(elapsed);
        if (elapsed < PUBLISHING_SCENE_DURATION) frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }).catch(() => {
      // The confirmation and its navigation remain available if artwork fails to load.
      if (canvas.current && !stopped) canvas.current.hidden = true;
    });

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      motion.removeEventListener("change", stopMotion);
    };
  }, [kind]);

  return <div className="bg-[#f1dfab]">
    <p className="v6-h2 px-4 pt-3 text-center text-petrol">Out into the world!</p>
    <canvas ref={canvas} width={PUBLISHING_SCENE_WIDTH} height={PUBLISHING_SCENE_HEIGHT}
      className="block h-auto w-full [image-rendering:pixelated]" aria-hidden="true" />
  </div>;
}
