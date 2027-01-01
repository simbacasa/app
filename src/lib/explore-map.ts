import { areasFor, findArea } from "./areas";

/** A place on Explore's map: a 500 m circle around a street, a neighbourhood or a whole town. Never an address. */
export type MapSpot = { name: string; lat: number; lng: number; kind: "street" | "area" | "town"; outside?: boolean };
type Town = { city: string; country: string };
type Home = Town & { neighbourhood: string | null; lat: number; lng: number; propertyDetails: { aroundStreet?: boolean } | null };
type Search = Town & { areas: readonly string[]; cityLat: number; cityLng: number };

/** Where a home goes on the map. Null when its city has neighbourhoods and the host didn't name one. */
export function homeSpot(home: Home): MapSpot | null {
  const { lat, lng, city, country } = home;
  const area = findArea(city, country, home.neighbourhood);
  const name = area?.name ?? home.neighbourhood?.trim();
  if (home.propertyDetails?.aroundStreet) return { name: name || city, lat, lng, kind: "street" };
  if (area) return { ...area, kind: "area" };
  if (name) return { name, lat, lng, kind: "area" };
  return areasFor(city, country).length ? null : { name: city, lat, lng, kind: "town" };
}

/** Every neighbourhood someone is looking in. Empty when they are happy anywhere in a city that has neighbourhoods. */
export function searchSpots(search: Search): MapSpot[] {
  const areas = search.areas.flatMap(name => findArea(search.city, search.country, name) ?? []);
  if (areas.length) return areas.map(area => ({ ...area, kind: "area" }));
  return areasFor(search.city, search.country).length ? []
    : [{ name: search.city, lat: search.cityLat, lng: search.cityLng, kind: "town" }];
}

export type Placed = { id: number; spot: MapSpot };
export type MapPin = { key: string; lat: number; lng: number; dx: number; dy: number; posts: Placed[] };
export type MapLabel = { name: string; lat: number; lng: number; dy: number; ids: number[] };

/** Screen pixels at a zoom, from the corner of MapLibre's 512 pixel world. */
function pixels({ lat, lng }: { lat: number; lng: number }, zoom: number) {
  const world = 512 * 2 ** zoom;
  const sin = Math.sin(lat * Math.PI / 180);
  return { x: (lng + 180) / 360 * world, y: (.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * world };
}

/** Zoomed out: one label per neighbourhood, moved apart where they would cover each other. */
export function mapLabels(placed: readonly Placed[], zoom: number, size: { height: number; room: number }): MapLabel[] {
  const groups = new Map<string, Placed[]>();
  for (const post of placed) groups.set(post.spot.name, [...groups.get(post.spot.name) ?? [], post]);
  const labels = [...groups].map(([name, posts]) => {
    // The middle of the neighbourhood where we know it, otherwise of its homes.
    const fixed = posts.filter(({ spot }) => spot.kind !== "street");
    const around = fixed.length ? fixed.slice(0, 1) : posts;
    const lat = around.reduce((sum, { spot }) => sum + spot.lat, 0) / around.length;
    const lng = around.reduce((sum, { spot }) => sum + spot.lng, 0) / around.length;
    const { x, y } = pixels({ lat, lng }, zoom);
    return { name, lat, lng, x, y, from: y, width: name.length * 8 + size.room, ids: [...new Set(posts.map(post => post.id))] };
  }).sort((a, b) => a.y - b.y);
  for (let round = 0; round < 40; round++) {
    let moved = false;
    for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) {
      const a = labels[i], b = labels[j];
      const overlap = size.height - (b.y - a.y) * (b.from >= a.from ? 1 : -1);
      if (Math.abs(a.x - b.x) >= (a.width + b.width) / 2 || overlap < .5) continue;
      // Whatever lies further north stays on top.
      const down = b.from >= a.from ? 1 : -1;
      a.y -= down * overlap / 2;
      b.y += down * overlap / 2;
      moved = true;
    }
    if (!moved) break;
  }
  return labels.map(({ name, lat, lng, y, from, ids }) => ({ name, lat, lng, dy: Math.round(y - from), ids }));
}

/**
 * Zoomed in: one pin per post. Posts at the same point, such as the middle of
 * a neighbourhood, stand side by side. What still overlaps becomes a pile.
 */
export function mapPins(placed: readonly Placed[], zoom: number, size: { width: number; height: number }): MapPin[] {
  const points = new Map<string, Placed[]>();
  for (const post of placed) {
    const key = `${post.spot.lat.toFixed(4)},${post.spot.lng.toFixed(4)}`;
    points.set(key, [...points.get(key) ?? [], post]);
  }
  const pins: (MapPin & { x: number; y: number; point: string })[] = [];
  for (const [point, posts] of points) {
    const columns = Math.min(4, Math.ceil(Math.sqrt(posts.length)));
    const rows = Math.ceil(posts.length / columns);
    posts.forEach((post, index) => {
      const row = Math.floor(index / columns);
      const inRow = Math.min(columns, posts.length - row * columns);
      const dx = (index % columns - (inRow - 1) / 2) * size.width;
      const dy = (row - (rows - 1) / 2) * size.height;
      const { lat, lng } = post.spot;
      const at = pixels(post.spot, zoom);
      const x = at.x + dx, y = at.y + dy;
      const pile = pins.find(pin => pin.point !== point
        && Math.abs(pin.x - x) < size.width * .8 && Math.abs(pin.y - y) < size.height * .8);
      if (pile) pile.posts.push(post);
      else pins.push({ key: `${post.id}-${post.spot.name}`, lat, lng, dx, dy, posts: [post], x, y, point });
    });
  }
  return pins.map(({ key, lat, lng, dx, dy, posts }) => ({ key, lat, lng, dx, dy, posts }));
}

export type GlobePlace = { name: string; label: string; lat: number; lng: number; count: number; href: string; pin: boolean };
