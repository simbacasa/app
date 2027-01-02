import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { nextJourney, threadPoints } from "./atmosphere";
import type { View } from "./projection";
import { starPixels } from "./star-sprite";
import { bubble, drawWish, wishBubble, wishPixel, wishTimes } from "./star-wish";
import styles from "./noticeglobe.module.css";

export function ShootingStarSprite({ size }: { size: number }) {
  return <svg width={size} height={size} viewBox="0 0 11 11" shapeRendering="crispEdges" aria-hidden="true">
    {starPixels.map(({ x, y, colour }) => <rect key={y * 11 + x} x={x} y={y} width={1} height={1} fill={colour} />)}
  </svg>;
}

/** Where the star is, as a share of the globe's width. `take` lifts it off the globe, and the next one comes after the usual rest. */
export type StarHandle = { at: () => { x: number; y: number } | undefined; take: () => void };

export function ShootingStar({ view, running, ref }: { view: View; running: boolean; ref?: Ref<StarHandle> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);
  const camera = useRef(view);
  useEffect(() => { camera.current = view; }, [view]);
  useImperativeHandle(ref, () => ({
    at: () => {
      const head = running ? threadPoints(elapsed.current, camera.current).at(-1) : undefined;
      return head && head.z > .05 && head.alpha > .3 ? { x: head.x, y: head.y } : undefined;
    },
    take: () => { elapsed.current = nextJourney(elapsed.current); },
  }), [running]);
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

/** The caught star: our lion rides in on a bigger one, picks it up with its wand and is off with the wish. `x` and `y` are shares of the globe's width. */
export function StarWish({ x, y, stageWidth, onDone }: { x: number; y: number; stageWidth: number; onDone: () => void }) {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const began = useRef<number>(undefined);
  const [words, setWords] = useState(false);
  const size = Math.ceil(stageWidth / wishPixel);
  useEffect(() => {
    const element = canvas.current, context = element?.getContext("2d");
    if (!element || !context || !frame.current) return;
    // The lion comes from one edge of the page and leaves at the other, without making the page wider.
    const box = frame.current.getBoundingClientRect();
    const before = Math.max(0, Math.floor(box.left / wishPixel));
    const after = Math.max(0, Math.floor((document.documentElement.clientWidth - box.left) / wishPixel) - size);
    const pad = Math.max(before, after), wishTime = wishTimes(pad);
    element.width = before + size + after;
    element.height = size;
    element.style.width = `${element.width * wishPixel}px`;
    element.style.marginLeft = `${-before * wishPixel}px`;
    let lion: HTMLImageElement | undefined;
    const image = new Image();
    image.onload = () => { lion = image; };
    image.src = "/brand/publishing/lion-sprites.png";
    let request = requestAnimationFrame(function draw(now) {
      began.current ??= now;
      const time = (now - began.current) / 1000;
      if (time >= wishTime.end) { onDone(); return; }
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, element.width, size);
      context.translate(before, 0);
      drawWish(context, { x: x * size, y: y * size }, size, pad, time, lion);
      // The words never show without their bubble.
      setWords(time > wishTime.words && time < wishTime.leaves - .05);
      request = requestAnimationFrame(draw);
    });
    return () => { cancelAnimationFrame(request); image.onload = null; };
  }, [x, y, size, onDone]);
  const at = wishBubble({ x: x * size, y: y * size }, size);
  return <div ref={frame} className={styles.wish} aria-hidden="true">
    <canvas ref={canvas} />
    {words && <span style={{ left: at.x * wishPixel, top: at.y * wishPixel, width: bubble.width * wishPixel, height: bubble.height * wishPixel }}>Make a wish…</span>}
  </div>;
}
