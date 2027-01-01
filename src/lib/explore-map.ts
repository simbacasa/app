import { findArea } from "./areas";

/** A place on Explore's map: a 500 m circle around a street, a neighbourhood or a whole town. Never an address. */
export type MapSpot = { name: string; lat: number; lng: number; kind: "street" | "area" | "town"; outside?: boolean };
type Town = { city: string; country: string };
type Home = Town & { neighbourhood: string | null; /** What the card says, such as "Neukölln, Berlin". */ area?: string; lat: number; lng: number; propertyDetails: { aroundStreet?: boolean } | null };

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

/** Home seekers share one pin per town. The neighbourhoods they'd like are on their cards. */
export function searchSpots(searches: readonly { id: number; town: string; lat: number; lng: number; outside: boolean }[]): Map<number, MapSpot> {
  const towns = new Map<string, MapSpot>();
  return new Map(searches.map(({ id, town, lat, lng, outside }) => {
    const spot = towns.get(town) ?? { name: town, lat, lng, kind: "town" as const, ...(outside && { outside }) };
    towns.set(town, spot);
    return [id, spot];
  }));
}

export type Placed = { id: number; spot: MapSpot };
export type MapPin = { key: string; lat: number; lng: number; dx: number; dy: number; posts: Placed[] };
/** `photos`: its posts show their photos instead of sharing our pin. */
export type MapLabel = { name: string; lat: number; lng: number; dy: number; ids: number[]; photos: boolean };

/** Screen pixels at a zoom, from the corner of MapLibre's 512 pixel world. */
function pixels({ lat, lng }: { lat: number; lng: number }, zoom: number) {
  const world = 512 * 2 ** zoom;
  const sin = Math.sin(lat * Math.PI / 180);
  return { x: (lng + 180) / 360 * world, y: (.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * world };
}

/** A photo moved further than this would say something wrong about where the home is. */
const farthest = 34;
/** More photos in a row than this would say too little about where they are. */
const inRow = 3;

/**
 * Zoomed out: one label per neighbourhood, moved apart where they would cover
 * each other. With `photo`, its posts show their photos wherever those cover
 * no other label. Every neighbourhood decides by where the others lie, never by
 * what they turned into, so photos don't come and go while someone zooms.
 */
export function mapLabels(placed: readonly Placed[], zoom: number, size: { height: number; room: number }, photo?: { width: number; height: number }): MapLabel[] {
  const pins = spread(placed, zoom, size);
  /** What a label covers: its pin or photos, and its name below. */
  const parts = ({ x, y, name, ids }: Pin, photos: boolean) => {
    const half = (photos ? photo!.height : size.height) / 2;
    const picture = photos ? photo!.width * ids.length : 28, words = name.length * 8 + (photos || ids.length < 2 ? 4 : 22);
    return [{ x, width: picture, top: y - half, bottom: y + half - 20 }, { x, width: words, top: y + half - 20, bottom: y + half }];
  };
  const covers = (a: Pin, b: Pin, pinned: boolean) => parts(a, true).some(one => parts(b, !pinned).some(other =>
    Math.abs(one.x - other.x) < (one.width + other.width) / 2 && one.top < other.bottom && other.top < one.bottom));
  const few = (pin: Pin) => pin.ids.length <= inRow;
  // Of two that don't both fit, the one with fewer posts keeps its photo.
  const first = (a: Pin, b: Pin) => (a.ids.length - b.ids.length || a.ids[0] - b.ids[0]) < 0;
  return pins.map(pin => ({
    name: pin.name, lat: pin.lat, lng: pin.lng, dy: Math.round(pin.y - pin.from), ids: pin.ids,
    photos: photo !== undefined && few(pin) && Math.abs(pin.y - pin.from) <= farthest && pins.every(other => other === pin
      || (!covers(pin, other, true) && (!few(other) || first(pin, other) || !covers(pin, other, false)))),
  }));
}

type Pin = { name: string; lat: number; lng: number; x: number; y: number; from: number; ids: number[]; width: number; height: number };
function spread(placed: readonly Placed[], zoom: number, size: { height: number; room: number }): Pin[] {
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
    return { name, lat, lng, x, y, from: y, ids, width: name.length * 8 + size.room, height: size.height };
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
  return labels;
}

/** This many posts close together still stand side by side. */
const sideBySide = 4;

/**
 * Zoomed in: one pin per post. Where pins would cover each other, or stand at
 * the same point, a few of them move side by side and more become a pile.
 */
export function mapPins(placed: readonly Placed[], zoom: number, size: { width: number; height: number }): MapPin[] {
  const columns = (count: number) => count > sideBySide ? 1 : Math.ceil(Math.sqrt(count));
  const rows = (count: number) => count > sideBySide ? 1 : Math.ceil(count / columns(count));
  let groups = placed.map(post => ({ posts: [post], lat: post.spot.lat, lng: post.spot.lng, ...pixels(post.spot, zoom) }));
  const overlap = (a: typeof groups[number], b: typeof groups[number]) =>
    Math.abs(a.x - b.x) < (columns(a.posts.length) + columns(b.posts.length)) / 2 * size.width - .5
    && Math.abs(a.y - b.y) < (rows(a.posts.length) + rows(b.posts.length)) / 2 * size.height - .5;
  for (let i = 0; i < groups.length;) {
    const other = groups.findIndex((group, j) => j !== i && overlap(groups[i], group));
    if (other < 0) { i++; continue; }
    const posts = [...groups[Math.min(i, other)].posts, ...groups[Math.max(i, other)].posts];
    const middle = (key: "lat" | "lng") => posts.reduce((sum, { spot }) => sum + spot[key], 0) / posts.length;
    const [lat, lng] = [middle("lat"), middle("lng")];
    groups = [...groups.filter((_, j) => j !== i && j !== other), { posts, lat, lng, ...pixels({ lat, lng }, zoom) }];
    i = 0;
  }
  return groups.flatMap(({ posts, lat, lng }) => {
    const key = ({ id, spot }: Placed) => `${id}-${spot.name}`;
    if (posts.length > sideBySide) return [{ key: key(posts[0]), lat, lng, dx: 0, dy: 0, posts }];
    const across = columns(posts.length), down = rows(posts.length);
    return posts.map((post, index) => {
      const row = Math.floor(index / across);
      const inRow = Math.min(across, posts.length - row * across);
      return { key: key(post), lat, lng, dx: (index % across - (inRow - 1) / 2) * size.width, dy: (row - (down - 1) / 2) * size.height, posts: [post] };
    });
  });
}

export type GlobePlace = { name: string; label: string; lat: number; lng: number; count: number; href: string };

/** The pin of the open post stays free: whatever would cover it moves aside, the shorter way. */
export function keepFree(pins: MapPin[], open: number | undefined, zoom: number, size: { width: number; height: number }): MapPin[] {
  const own = pins.find(({ posts }) => posts.some(({ id }) => id === open));
  if (!own) return pins;
  const at = pixels(own, zoom), room = { x: size.width / 2 + 18, y: size.height / 2 + 20 };
  return pins.map(pin => {
    if (pin === own) return pin;
    const { x, y } = pixels(pin, zoom), [across, down] = [x + pin.dx - at.x - own.dx, y + pin.dy - at.y - own.dy];
    const [right, below] = [room.x - Math.abs(across), room.y - Math.abs(down)];
    if (right <= 0 || below <= 0) return pin;
    return right <= below ? { ...pin, dx: Math.round(pin.dx + (across < 0 ? -right : right)) } : { ...pin, dy: Math.round(pin.dy + (down < 0 ? -below : below)) };
  });
}

/**
 * Short enough for below a small photo. An amount on its own is per month, as most are. Everything else says
 * what it is for, or €80 a night would look cheaper than €900 a month next to it.
 */
export const pinPrice = (text: string | null) => text?.split(" · ")[0].replace(/ \/ (month|Monat)$/, "").replace(" / ", "/");
