import type { View } from "@/components/noticeglobe/projection";

/** Zooming in on Explore's globe: three steps to a city's map, as many as lead back out of it. */
export const closest = 4;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const zoomOf = (view: View) => view.zoom ?? 1;
export const atClosest = (view: View) => zoomOf(view) > closest - .05;

/** Turns the globe by part of its own width, so that the land stays under the finger. */
export function turned(view: View, x: number, y: number): View {
  const degrees = 122.5 / zoomOf(view);
  return { ...view, lat: clamp(view.lat + y * degrees, -85, 85),
    lng: (view.lng - x * degrees / Math.max(.4, Math.cos(view.lat * Math.PI / 180))) % 360 };
}
/** Zooms while the land at this point, measured from the middle, stays where it is. */
export function zoomed(view: View, to: number, at = { x: 0, y: 0 }): View {
  const zoom = clamp(to, 1, closest), part = zoomOf(view) / zoom;
  return { ...turned({ ...view, zoom }, -at.x * (1 / part - 1), -at.y * (1 / part - 1)), zoom };
}

/** Past the closest step a wheel opens the map. As on the map, it takes a second move. */
export function wheelPastLimit() {
  let last = 0, far = 0, ready = false;
  return (event: Pick<WheelEvent, "timeStamp" | "deltaY" | "deltaMode" | "ctrlKey">, atLimit: boolean) => {
    if (event.timeStamp - last > 250) { ready = atLimit; far = 0; }
    last = event.timeStamp;
    if (!ready) return false;
    far = event.deltaY >= 0 ? 0 : far - event.deltaY * (event.deltaMode ? 40 : event.ctrlKey ? 8 : 1);
    if (far <= 180) return false;
    ready = false;
    return true;
  };
}
