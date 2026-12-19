import { useEffect, useRef } from "react";
import { threadPoints } from "./atmosphere";
import type { View } from "./projection";
import styles from "./noticeglobe.module.css";

const sprite = [
  ".....p.....",
  "....pyp....",
  "....pip....",
  "ppppiyppppp",
  ".pyiiiyyyyp",
  "..pyiyyyyp.",
  "...pyyyyp..",
  "..pyyoyyyp.",
  "..pypppyyp.",
  "..pp...pp..",
  "..p.....p..",
];

const palette: Record<string, string> = { p: "#175756", y: "#ecc466", i: "#fff0be", o: "#ce9e51" };
const starPixels = sprite.flatMap((row, y) => Array.from(row).flatMap((key, x) =>
  palette[key] ? [{ x, y, colour: palette[key] }] : []));

export function ShootingStarSprite({ size }: { size: number }) {
  return <svg width={size} height={size} viewBox="0 0 11 11" shapeRendering="crispEdges" aria-hidden="true">
    {starPixels.map(({ x, y, colour }) => <rect key={y * 11 + x} x={x} y={y} width={1} height={1} fill={colour} />)}
  </svg>;
}

export function ShootingStar({ view, running }: { view: View; running: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);
  const camera = useRef(view);
  useEffect(() => { camera.current = view; }, [view]);
  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context || !running) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let last: number | undefined;
    let lastPaint = -Infinity;

    const resize = () => {
      const size = Math.round(element.clientWidth);
      if (size > 0 && element.width !== size) element.width = element.height = size;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();

    let visible = false;
    const draw = (time: number) => {
      if (document.hidden || reduced.matches || !visible) return;
      frame = requestAnimationFrame(draw);
      elapsed.current += last === undefined ? 0 : Math.min(time - last, 80);
      last = time;
      if (time - lastPaint < 30) return;
      lastPaint = time;
      const size = element.width;
      const points = threadPoints(elapsed.current, camera.current);
      context.clearRect(0, 0, size, size);
      for (let index = 1; index < points.length; index++) {
        const from = points[index - 1], to = points[index];
        if (from.z <= .015 || to.z <= .015 || to.alpha <= 0) continue;
        const near = index > points.length * .65;
        context.lineWidth = near ? 1.6 : 1;
        context.globalAlpha = to.alpha * (near ? .88 : .7);
        context.strokeStyle = near ? "#f3ca74" : "#c99646";
        context.beginPath();
        context.moveTo(Math.round(from.x * size) + .5, Math.round(from.y * size) + .5);
        context.lineTo(Math.round(to.x * size) + .5, Math.round(to.y * size) + .5);
        context.stroke();
        if (near && index < points.length - 2 && index % 4 === 0) {
          context.fillStyle = "#ffedb9";
          context.fillRect(Math.round(to.x * size), Math.round(to.y * size), 1, 1);
        }
      }
      const head = points.at(-1);
      if (!head || head.z <= .015 || head.alpha <= 0) return;
      const x = Math.round(head.x * size) - 5, y = Math.round(head.y * size) - 5;
      const fade = head.alpha * Math.min(1, (head.z - .015) / .12);
      context.globalAlpha = fade * .13;
      context.fillStyle = "#ffe09b";
      context.fillRect(x+2, y+1, 7, 9);
      context.fillRect(x+1, y+3, 9, 5);
      context.globalAlpha = fade * (.93 + .07 * Math.cos(elapsed.current * .002));
      for (const pixel of starPixels) {
        context.fillStyle = pixel.colour;
        context.fillRect(x + pixel.x, y + pixel.y, 1, 1);
      }
      context.globalAlpha = 1;
    };

    const sync = () => {
      cancelAnimationFrame(frame);
      last = undefined;
      context.clearRect(0, 0, element.width, element.height);
      if (!document.hidden && !reduced.matches && visible) frame = requestAnimationFrame(draw);
    };
    const visibility = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      sync();
    });
    visibility.observe(element);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      visibility.disconnect();
      cancelAnimationFrame(frame);
      context.clearRect(0, 0, element.width, element.height);
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", sync);
    };
  }, [running]);

  return <canvas aria-hidden="true" ref={canvas} className={styles.thread} width={1} height={1} />;
}
