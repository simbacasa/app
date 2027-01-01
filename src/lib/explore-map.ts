import { findArea } from "./areas";

/** A place on Explore's map: a 500 m circle around a street, a neighbourhood or a whole town. Never an address. */
export type MapSpot = { name: string; lat: number; lng: number; kind: "street" | "area" | "town"; outside?: boolean };
type Town = { city: string; country: string };
type Home = Town & { neighbourhood: string | null; /** What the card says, such as "Neukölln, Berlin". */ area?: string; lat: number; lng: number; propertyDetails: { aroundStreet?: boolean } | null };
type Search = Town & { areas: readonly string[]; cityLat: number; cityLng: number };

/** Where a home goes on the map. Without a neighbourhood it stands at the middle of its town. */
export function homeSpot(home: Home): MapSpot {
  const { lat, lng, city, country } = home;
  // Older homes only name their neighbourhood in the line on the card.
  const area = findArea(city, country, home.neighbourhood ?? home.area?.split(",")[0] ?? null);
  const name = area?.name ?? home.neighbourhood?.trim();
  if (home.propertyDetails?.aroundStreet) return { name: name || city, lat, lng, kind: "street" };
  if (area) return { ...area, kind: "area" };
  if (name) return { name, lat, lng, kind: "area" };
  return { name: city, lat, lng, kind: "town" };
}

/** Every neighbourhood someone is looking in. Someone happy anywhere stands at the middle of the town. */
export function searchSpots(search: Search): MapSpot[] {
  const areas = search.areas.flatMap(name => findArea(search.city, search.country, name) ?? []);
  if (areas.length) return areas.map(area => ({ ...area, kind: "area" }));
  return [{ name: search.city, lat: search.cityLat, lng: search.cityLng, kind: "town" }];
}

export type Placed = { id: number; spot: MapSpot };
export type MapPin = { key: string; lat: number; lng: number; dx: number; dy: number; posts: Placed[] };
/** `picture`: the only post of its neighbourhood, shown with its photo instead of our pin. */
export type MapLabel = { name: string; lat: number; lng: number; dy: number; ids: number[]; picture: boolean };

/** Screen pixels at a zoom, from the corner of MapLibre's 512 pixel world. */
function pixels({ lat, lng }: { lat: number; lng: number }, zoom: number) {
  const world = 512 * 2 ** zoom;
  const sin = Math.sin(lat * Math.PI / 180);
  return { x: (lng + 180) / 360 * world, y: (.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * world };
}

/** Photos moved further than this from their neighbourhood would say something wrong about where they are. */
const farthest = 34;

/**
 * Zoomed out: one label per neighbourhood, moved apart where they would cover
 * each other. With `pictures`, every neighbourhood with a single post shows its
 * photo, as long as there are at most `most` of them and all find room. So a
 * pin beside photos always means several posts.
 */
export function mapLabels(placed: readonly Placed[], zoom: number, size: { height: number; room: number }, pictures?: { width: number; height: number; most: number }): MapLabel[] {
  const pins = spread(placed, zoom, size);
  const alone = new Set(pins.filter(({ ids }) => ids.length === 1).map(({ name }) => name));
  if (!pictures || alone.size > pictures.most) return pins;
  const labels = spread(placed, zoom, size, { ...pictures, names: alone });
  // Where the pins alone already need room, photos may move a little more.
  const before = new Map(pins.map(({ name, dy }) => [name, Math.max(farthest, Math.abs(dy) + 8)]));
  return labels.every(({ name, dy }) => Math.abs(dy) <= before.get(name)!) ? labels : pins;
}

function spread(placed: readonly Placed[], zoom: number, size: { height: number; room: number }, pictures?: { width: number; height: number; names: ReadonlySet<string> }): MapLabel[] {
  const groups = new Map<string, Placed[]>();
  for (const post of placed) groups.set(post.spot.name, [...groups.get(post.spot.name) ?? [], post]);
  const labels = [...groups].map(([name, posts]) => {
    // The middle of the neighbourhood where we know it, otherwise of its homes.
    const fixed = posts.filter(({ spot }) => spot.kind !== "street");
    const around = fixed.length ? fixed.slice(0, 1) : posts;
    const lat = around.reduce((sum, { spot }) => sum + spot.lat, 0) / around.length;
    const lng = around.reduce((sum, { spot }) => sum + spot.lng, 0) / around.length;
    const { x, y } = pixels({ lat, lng }, zoom);
    const ids = [...new Set(posts.map(post => post.id))];
    const picture = pictures?.names.has(name) ?? false;
    const width = name.length * 8 + size.room;
    return { name, lat, lng, x, y, from: y, ids, picture, width: picture ? Math.max(width, pictures!.width) : width, height: picture ? pictures!.height : size.height };
  }).sort((a, b) => a.y - b.y);
  for (let round = 0; round < 40; round++) {
    let moved = false;
    for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) {
      const a = labels[i], b = labels[j];
      const overlap = (a.height + b.height) / 2 - (b.y - a.y) * (b.from >= a.from ? 1 : -1);
      if (Math.abs(a.x - b.x) >= (a.width + b.width) / 2 || overlap < .5) continue;
      // Whatever lies further north stays on top.
      const down = b.from >= a.from ? 1 : -1;
      a.y -= down * overlap / 2;
      b.y += down * overlap / 2;
      moved = true;
    }
    if (!moved) break;
  }
  return labels.map(({ name, lat, lng, y, from, ids, picture }) => ({ name, lat, lng, dy: Math.round(y - from), ids, picture }));
}

/**
 * Zoomed in: one pin per post. Posts at the same point, such as the middle of
 * a neighbourhood, stand side by side while they are few. Otherwise, and where
 * pins would overlap, they become a pile.
 */
export function mapPins(placed: readonly Placed[], zoom: number, size: { width: number; height: number }): MapPin[] {
  const points = new Map<string, Placed[]>();
  for (const post of placed) {
    const key = `${post.spot.lat.toFixed(4)},${post.spot.lng.toFixed(4)}`;
    points.set(key, [...points.get(key) ?? [], post]);
  }
  const pins: (MapPin & { x: number; y: number; point: string })[] = [];
  for (const [point, posts] of points) {
    if (posts.length > 4) {
      const { lat, lng } = posts[0].spot;
      pins.push({ key: `${posts[0].id}-${posts[0].spot.name}`, lat, lng, dx: 0, dy: 0, posts: [...posts], ...pixels(posts[0].spot, zoom), point });
      continue;
    }
    const columns = Math.ceil(Math.sqrt(posts.length));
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

/** Too many posts side by side for a photo each. Those at the same point count once. */
export function isCrowded(placed: readonly Placed[], zoom: number, size: { width: number; height: number }): boolean {
  const points = [...new Map(placed.map(({ spot }) => [`${spot.lat.toFixed(4)},${spot.lng.toFixed(4)}`, pixels(spot, zoom)])).values()];
  return points.some(({ x, y }) => points.filter(point => Math.abs(point.x - x) < size.width * 1.6 && Math.abs(point.y - y) < size.height * 1.6).length > 4);
}

export type GlobePlace = { name: string; label: string; lat: number; lng: number; count: number; href: string };
