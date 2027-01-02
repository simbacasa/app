import { baseRadius, globeSize, type View } from "@/components/noticeglobe/projection";
import { sphericalDistanceM } from "@/lib/search-distance";

/** Pins nearer than this share one. */
export const pinRoom = 34;
type Spot = { lat: number; lng: number };
/** Towns this close to a bigger place belong to its pin at every zoom: on a globe they are the same spot. */
const townsM = 60_000;

/** Every city with the towns around it, the one with the most posts first. */
export function cities<Place extends Spot & { count: number }>(places: readonly Place[]): Place[][] {
  const found: Place[][] = [];
  for (const place of [...places].sort((a, b) => b.count - a.count)) {
    const city = found.find(([centre]) => sphericalDistanceM(centre, place) < townsM);
    if (city) city.push(place);
    else found.push([place]);
  }
  return found;
}
/** As close as it takes for every city to have its own pin, on a globe this wide. Only a tap leads further. */
export function closestZoom(found: readonly Spot[][], width: number) {
  let zoom = 2;
  found.forEach(([a], index) => { for (const [b] of found.slice(index + 1)) {
    const apart = sphericalDistanceM(a, b) / 6_371_000 * baseRadius / globeSize * width;
    zoom = Math.max(zoom, (pinRoom + 4) / apart);
  } });
  return Math.min(10, zoom);
}
/** Between a city's map and the whole globe: close by, with the nearest other cities still in sight. */
export function nearbyZoom(found: readonly Spot[][], middle: Spot, closest: number) {
  const others = found.map(([city]) => sphericalDistanceM(middle, city)).filter(away => away > townsM && away < 6_000_000).sort((a, b) => a - b);
  if (!others.length) return Math.min(closest, 2);
  const away = Math.sin(others[Math.min(2, others.length - 1)] / 6_371_000) * baseRadius / globeSize;
  return Math.min(closest, Math.max(2, .36 / away));
}
/** A tap on a shared pin: as close as its cities need for a pin and a name each, all of them in sight. Nothing if coming closer doesn't part them. */
export function groupView(spots: readonly Spot[], all: readonly Spot[], now: View, closest: number, width: number): View | undefined {
  const rad = Math.PI / 180, size = baseRadius / globeSize;
  const sum = { x: 0, y: 0, z: 0 };
  for (const { lat, lng } of spots) {
    sum.x += Math.cos(lat * rad) * Math.cos(lng * rad);
    sum.y += Math.cos(lat * rad) * Math.sin(lng * rad);
    sum.z += Math.sin(lat * rad);
  }
  const middle = { lat: Math.atan2(sum.z, Math.hypot(sum.x, sum.y)) / rad, lng: Math.atan2(sum.y, sum.x) / rad };
  if (spots.every(spot => sphericalDistanceM(spots[0], spot) < townsM)) return undefined;
  // Their neighbours count too, otherwise a city would only change whom it shares with.
  const gaps = spots.flatMap(a => all.map(b => sphericalDistanceM(a, b))).filter(gap => gap > townsM);
  const edge = Math.max(...spots.map(spot => Math.sin(Math.min(1.5, sphericalDistanceM(middle, spot) / 6_371_000)))) * size;
  const zoom = Math.min(closest, .36 / edge, Math.max(2, 1.5 * pinRoom / (Math.min(...gaps) / 6_371_000 * size * width)));
  return zoom > zoomOf(now) * 1.1 ? { ...middle, zoom } : undefined;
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

const sides = ["below", "above", "right", "left"] as const;
/** From here on the names stand beside their pins. */
export const namesFrom = 1.9;
/** Which side of its pin each name goes to, wherever it covers nothing. Pins for several cities have no name. */
export function nameSides(pins: readonly { x: number; y: number; name?: string }[], width: number) {
  const taken = pins.map(({ x, y }) => ({ left: x * width - 20, right: x * width + 14, top: y * width - 34, bottom: y * width + 2 }));
  return pins.map((pin, index) => {
    if (!pin.name) return undefined;
    const x = pin.x * width, y = pin.y * width, half = pin.name.length * 4 + 2;
    return sides.find(side => {
      const middle = x + (side === "right" ? half + 15 : side === "left" ? -half - 21 : 0);
      const top = y + (side === "below" ? 4 : side === "above" ? -52 : -26);
      const own = { left: middle - half, right: middle + half, top, bottom: top + 17 };
      if (own.left < -12 || own.right > width + 12 || taken.some((other, at) => at !== index
        && own.left < other.right && other.left < own.right && own.top < other.bottom && other.top < own.bottom)) return false;
      taken.push(own);
      return true;
    });
  });
}
