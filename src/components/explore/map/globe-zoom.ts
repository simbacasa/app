import { baseRadius, globeSize, type View } from "@/components/noticeglobe/projection";
import type { GlobePlace } from "@/lib/explore-map";
import { sphericalDistanceM } from "@/lib/search-distance";

/** Pins nearer than this share one. */
export const pinRoom = 34;
/** Towns this close to a bigger place belong to its pin at every zoom: on a globe they are the same spot. */
const townsM = 60_000;

/** Every city with the towns around it, the one with the most posts first. */
export function cities(places: readonly GlobePlace[]): GlobePlace[][] {
  const found: GlobePlace[][] = [];
  for (const place of [...places].sort((a, b) => b.count - a.count)) {
    const city = found.find(([centre]) => sphericalDistanceM(centre, place) < townsM);
    if (city) city.push(place);
    else found.push([place]);
  }
  return found;
}
/** As close as it takes for every city to have its own pin, on a globe this wide. Only a tap leads further. */
export function closestZoom(found: readonly GlobePlace[][], width: number) {
  let zoom = 2;
  found.forEach(([a], index) => { for (const [b] of found.slice(index + 1)) {
    const apart = sphericalDistanceM(a, b) / 6_371_000 * baseRadius / globeSize * width;
    zoom = Math.max(zoom, (pinRoom + 4) / apart);
  } });
  return Math.min(10, zoom);
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const zoomOf = (view: View) => view.zoom ?? 1;

/** Turns the globe by part of its own width, so that the land stays under the finger. */
export function turned(view: View, x: number, y: number): View {
  const degrees = 122.5 / zoomOf(view);
  return { ...view, lat: clamp(view.lat + y * degrees, -85, 85),
    lng: (view.lng - x * degrees / Math.max(.4, Math.cos(view.lat * Math.PI / 180))) % 360 };
}
/** Zooms while the land at this point, measured from the middle, stays where it is. */
export function zoomed(view: View, to: number, closest: number, at = { x: 0, y: 0 }): View {
  const zoom = clamp(to, 1, closest), part = zoomOf(view) / zoom;
  return { ...turned({ ...view, zoom }, -at.x * (1 / part - 1), -at.y * (1 / part - 1)), zoom };
}
