import type { Map as MapLibreMap } from "maplibre-gl";
import type { View } from "@/components/noticeglobe/projection";
import { mapStyle } from "./map-style";

/** The way between the globe and a city's map, so that one grows out of the other. */
type Crossing = { to: "map"; picture: HTMLCanvasElement; box: DOMRect; at: number } | { to: "globe"; at: number };

let crossing: Crossing | null = null;
/** What the globe showed last, or where the map was when it became the globe. */
let view: View | undefined;

/** Back in the browser leads to the globe as it was. Any other way out of a city, such as clearing the place, to the whole of it. */
let wentBack = -Infinity;
if (typeof window !== "undefined") window.addEventListener("popstate", () => { wentBack = performance.now(); });
export const globeView = () => view && (performance.now() - wentBack < 3000 ? view : { lat: view.lat, lng: view.lng });
export const keepGlobeView = (next: View) => { view = next; };

export function leaveForMap(canvas: HTMLCanvasElement | null | undefined) {
  if (!canvas) return;
  const picture = document.createElement("canvas");
  picture.width = canvas.width;
  picture.height = canvas.height;
  picture.getContext("2d")?.drawImage(canvas, 0, 0);
  crossing = { to: "map", picture, box: canvas.getBoundingClientRect(), at: performance.now() };
}
export function leaveForGlobe(from: View) {
  view = from;
  crossing = { to: "globe", at: performance.now() };
}
/** How someone got here, if it was just now and not by the browser's Back. */
export function arrivedFrom<To extends Crossing["to"]>(to: To): Extract<Crossing, { to: To }> | null {
  return crossing?.to === to && performance.now() - crossing.at < 10_000 ? crossing as Extract<Crossing, { to: To }> : null;
}
export const endCrossing = () => { crossing = null; };

/** The page glides until all of the map or globe stands above the bottom menu. True when its end was out of sight.
    On computers it stops at the row with Cards and Map, unless the window is too low for that. */
export function showWhole(element: HTMLElement | null) {
  if (!element) return false;
  const menu = document.querySelector<HTMLElement>(".app-taskbar");
  const page = element.closest(".app-scroll");
  // While the page opens, the menu comes a moment later and takes its room.
  if (!menu?.offsetHeight && page) {
    const height = page.clientHeight;
    const size = new ResizeObserver(() => { if (page.clientHeight < height) { size.disconnect(); glide(element); } });
    size.observe(page);
    setTimeout(() => size.disconnect(), 4000);
  }
  return glide(element);
}
function glide(element: HTMLElement) {
  const end = document.querySelector<HTMLElement>(".app-taskbar");
  const menu = end?.offsetHeight ? end.getBoundingClientRect().top : innerHeight;
  const { top, bottom } = element.getBoundingClientRect();
  const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
  const room = bottom + (parseFloat(getComputedStyle(element).scrollMarginBottom) || 0);
  const row = matchMedia("(min-width: 1024px)").matches ? document.querySelector(".explore-view") : null;
  const stop = row ? row.getBoundingClientRect().top - parseFloat(getComputedStyle(row).scrollMarginTop) : 0;
  if (row && room - stop <= menu + 1) { if (top < 0 || room > menu) row.scrollIntoView({ block: "start", behavior }); }
  else element.scrollIntoView({ block: "nearest", behavior });
  return bottom > menu;
}

/** The map's code, its worker and what every city's map needs, while people still look at the globe. */
let warm: Promise<unknown> | undefined;
let pieces: string | undefined;
export function warmMap() {
  warm ??= loadMap().then(maplibre => {
    maplibre.prewarm();
    const source = mapStyle.sources.map;
    const letters = mapStyle.glyphs?.replace("{fontstack}", "Noto%20Sans%20Regular").replace("{range}", "0-255");
    return Promise.all([
      "url" in source && source.url && fetch(source.url).then(answer => answer.json()).then(({ tiles }: { tiles?: string[] }) => { pieces = tiles?.[0]; }),
      letters && fetch(letters).then(answer => answer.arrayBuffer()),
    ]);
  }).catch(() => { warm = undefined; });
}
/** The pieces of the map a city opens with, fetched while the globe turns to it. The map then finds them in the browser's cache. */
export function warmCity({ lat, lng, count }: { lat: number; lng: number; count: number }) {
  if (!pieces) return;
  const zoom = count === 1 ? 11 : 10, world = 2 ** zoom, sin = Math.sin(lat * Math.PI / 180);
  const x = (lng + 180) / 360 * world, y = (.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * world;
  const [across, down] = [Math.min(innerWidth, 1152) / 1100, .55];
  for (let column = Math.floor(x - across); column <= x + across; column++) for (let row = Math.floor(y - down); row <= y + down; row++) {
    void fetch(pieces.replace("{z}", String(zoom)).replace("{x}", String((column + world) % world)).replace("{y}", String(row))).then(answer => answer.arrayBuffer()).catch(() => undefined);
  }
}
export async function loadMap() {
  const maplibre = await import("maplibre-gl");
  // Next's bundler breaks the library's own worker. See listings-map.tsx.
  maplibre.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");
  return maplibre;
}

/** Further out there is only the globe: the map of one city would make a whole country look empty. */
export const cityLimit = 9;
/** Less than this left to zoom out isn't worth a click of its own. */
const lastStep = .75;

/** Past its last step the map becomes the globe. By hand or wheel only with a second move, so nobody lands there by accident. */
export function zoomOutToGlobe(map: MapLibreMap, labels: { out: string; globe: string }, go: () => void) {
  const box = map.getContainer();
  const button = box.querySelector<HTMLButtonElement>(".maplibregl-ctrl-zoom-out");
  const atLimit = () => map.getZoom() <= map.getMinZoom() + .05;
  const onLastStep = () => map.getZoom() < map.getMinZoom() + lastStep;

  // The library switches its minus off at the limit. Ours leads on from there.
  const update = () => {
    if (!button) return;
    button.disabled = false;
    button.setAttribute("aria-disabled", "false");
    const label = onLastStep() ? labels.globe : labels.out;
    button.title = label;
    button.setAttribute("aria-label", label);
  };
  const click = (event: Event) => {
    if (!onLastStep()) return;
    event.stopPropagation();
    go();
  };
  const key = (event: KeyboardEvent) => {
    if (event.key !== "-" || event.target !== map.getCanvas() || !onLastStep()) return;
    event.stopPropagation();
    go();
  };

  let last = 0, far = 0, ready = false;
  const wheel = (event: WheelEvent) => {
    // A wheel or trackpad keeps rolling after the limit. Only a new move counts.
    if (event.timeStamp - last > 250) { ready = atLimit(); far = 0; }
    last = event.timeStamp;
    if (!ready) return;
    far = event.deltaY <= 0 ? 0 : far + event.deltaY * (event.deltaMode ? 40 : event.ctrlKey ? 8 : 1);
    if (far > 180) { ready = false; go(); }
  };
  let fingers = 0;
  const apart = ({ touches: [a, b] }: TouchEvent) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  const touch = (event: TouchEvent) => { fingers = event.touches.length === 2 && atLimit() ? apart(event) : 0; };
  const pinch = (event: TouchEvent) => {
    if (!fingers || event.touches.length !== 2 || apart(event) > fingers * .7) return;
    fingers = 0;
    go();
  };

  update();
  map.on("zoom", update);
  button?.addEventListener("click", click, true);
  box.addEventListener("keydown", key, true);
  box.addEventListener("wheel", wheel, { capture: true, passive: true });
  box.addEventListener("touchstart", touch, { capture: true, passive: true });
  box.addEventListener("touchmove", pinch, { capture: true, passive: true });
  return () => {
    map.off("zoom", update);
    button?.removeEventListener("click", click, true);
    box.removeEventListener("keydown", key, true);
    box.removeEventListener("wheel", wheel, true);
    box.removeEventListener("touchstart", touch, true);
    box.removeEventListener("touchmove", pinch, true);
  };
}
