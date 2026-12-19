import { subsolarPoint } from "./atmosphere";

export type PostcardSeason = "spring" | "summer" | "autumn" | "winter" | "lush" | "dry";
export type PostcardLight = "morning" | "day" | "evening" | "night";
const twilightSky = {
  morning: ["#c4d9d4", "#cadcd2", "#d4dfcb", "#e0e1c4", "#ebe0bd"],
  evening: ["#caa8b0", "#d1aeb0", "#d9b6ab", "#e3c0ae", "#ebcab2"],
} as const;

export function drawTwilightSky(box: (x: number, y: number, width: number, height: number, colour: string) => void, light: PostcardLight) {
  if (light !== "morning" && light !== "evening") return;
  const palette = twilightSky[light];
  for (const [index, shade] of palette.entries()) {
    box(0, index * 6, 180, index === palette.length - 1 ? 36 : 6, shade);
  }
}

export type Climate = "temperate" | "cold" | "mediterranean" | "tropical" | "desert";
type Terrain = "park" | "hills" | "bay" | "canal" | "table" | "cliffs" | "mountains" | "desert" | "river" | "flat";
type Life = "market" | "cafe" | "laundry" | "boat" | "cyclist" | "birds" | "garden";
type Scene = { terrain: Terrain; climate: Climate; accent: string; life: Life; shore: number; snow?: boolean };
const scene = (terrain: Terrain, climate: Climate, accent: string, life: Life, shore = 0, snow = false): Scene =>
  ({ terrain, climate, accent, life, shore, snow });

export const localScenery: Record<string, Scene> = {
  Rome: scene("hills", "mediterranean", "#cda28c", "cafe"),
  "Los Angeles": scene("hills", "mediterranean", "#beab8d", "garden"),
  Vancouver: scene("mountains", "temperate", "#a0aca2", "boat", 180),
  Honolulu: scene("bay", "tropical", "#d2ba92", "birds", 180),
  Lima: scene("cliffs", "desert", "#c4aa8d", "market", 180),
  Santiago: scene("mountains", "mediterranean", "#bb947d", "cyclist", 0),
  Dakar: scene("bay", "tropical", "#c6a37d", "boat", 180),
  Nairobi: scene("park", "tropical", "#bca773", "market", 0),
  Mumbai: scene("bay", "tropical", "#c2a789", "boat", 180),
  Auckland: scene("hills", "temperate", "#aeb995", "boat", 180),
  Hamburg: scene("canal", "temperate", "#ab806d", "boat", 180),
  Munich: scene("mountains", "temperate", "#c5a68b", "market", 0, true),
  Bali: scene("hills", "tropical", "#b2b787", "garden"),
  "New York": scene("river", "temperate", "#a48776", "cafe", 63, true),
  Berlin: scene("park", "temperate", "#8dad96", "cyclist", 0, true),
  Barcelona: scene("bay", "mediterranean", "#d0a47b", "birds", 170),
  Amsterdam: scene("canal", "temperate", "#b48772", "boat"),
  Paris: scene("park", "temperate", "#c5a989", "cafe"),
  London: scene("river", "temperate", "#a88678", "garden"),
  Lisbon: scene("hills", "mediterranean", "#ca946e", "cafe", 36),
  Copenhagen: scene("canal", "cold", "#c6987c", "cyclist", 0, true),
  Istanbul: scene("hills", "temperate", "#ad907a", "boat", 180),
  Tokyo: scene("flat", "temperate", "#ad96a9", "cafe"),
  Kyoto: scene("mountains", "temperate", "#9d8c79", "garden", 0, true),
  Naples: scene("bay", "mediterranean", "#d1a283", "laundry", 180),
  Rio: scene("bay", "tropical", "#b9bf76", "birds", 180),
  "Reykjavík": scene("mountains", "cold", "#a99393", "birds", 0, true),
  Coastal: scene("cliffs", "temperate", "#928f79", "boat", 175),
  Village: scene("hills", "temperate", "#b68b73", "garden", 0, true),
  "Cape Town": scene("table", "mediterranean", "#d49a92", "garden", 110),
  Marrakech: scene("desert", "desert", "#cb917d", "market"),
  Porto: scene("hills", "mediterranean", "#cc9c76", "boat", 115),
  Sydney: scene("bay", "mediterranean", "#cbb696", "boat", 170),
  Bangkok: scene("river", "tropical", "#c2a876", "market", 90),
  Singapore: scene("bay", "tropical", "#a8b994", "garden", 100),
  "Mexico City": scene("canal", "temperate", "#b99a72", "boat", 130),
  "Buenos Aires": scene("flat", "temperate", "#a79d87", "cafe"),
  Seoul: scene("mountains", "temperate", "#958d81", "market", 0, true),
  Vienna: scene("park", "temperate", "#b8a585", "cafe", 0, true),
  Budapest: scene("river", "temperate", "#bca284", "boat", 150, true),
  Stockholm: scene("canal", "cold", "#cf9c79", "boat", 120, true),
  Oslo: scene("bay", "cold", "#979788", "birds", 170, true),
  Helsinki: scene("bay", "cold", "#bbc3a5", "market", 150, true),
  Zurich: scene("mountains", "temperate", "#9ca294", "boat", 120, true),
};

export function postcardMonth(now: Date, zone: string | undefined, lng: number) {
  const local = zone ? now : new Date(now.getTime() + lng * 240_000);
  return zone
    ? Number(new Intl.DateTimeFormat("en", { timeZone: zone, month: "numeric" }).format(local))
    : local.getUTCMonth() + 1;
}

const lushMonths: Record<string, readonly number[]> = {
  Bangkok: [5, 6, 7, 8, 9, 10],
  Bali: [10, 11, 12, 1, 2, 3],
  Rio: [10, 11, 12, 1, 2, 3, 4],
  Singapore: [1, 4, 5, 10, 11, 12],
  Honolulu: [11, 12, 1, 2, 3, 4],
  Lima: [6, 7, 8, 9, 10], // Cool marine fog, rather than a rainy season.
  Dakar: [7, 8, 9, 10],
  Nairobi: [3, 4, 5, 10, 11, 12],
  Mumbai: [6, 7, 8, 9, 10],
};

export function postcardSeason(now: Date, zone: string | undefined, lat: number, lng: number, climate: Climate, destination?: string): PostcardSeason {
  const month = postcardMonth(now, zone, lng);
  const localLushMonths = destination ? lushMonths[destination] : undefined;
  if (localLushMonths) return localLushMonths.includes(month) ? "lush" : "dry";
  const northernMonth = lat < 0 ? (month + 5) % 12 + 1 : month;
  if (climate === "tropical") return northernMonth >= 5 && northernMonth <= 10 ? "lush" : "dry";
  if (climate === "desert") return northernMonth >= 11 || northernMonth <= 3 ? "lush" : "dry";
  if (northernMonth >= 3 && northernMonth <= 5) return "spring";
  if (northernMonth >= 6 && northernMonth <= 8) return "summer";
  if (northernMonth >= 9 && northernMonth <= 11) return "autumn";
  return "winter";
}

export function regionalScenery(country: string, latitude: number): Scene {
  if (["MA", "AE", "QA", "KW", "SA"].includes(country)) return scene("flat", "desert", "#c49b78", "market");
  if (Math.abs(latitude) < 23.5) return scene("flat", "tropical", "#a8b28a", "garden");
  if (Math.abs(latitude) >= 55) return scene("flat", "cold", "#a69f8a", "garden", 0, true);
  return scene("flat", "temperate", "#b1a78b", "garden");
}

type Box = (x: number, y: number, width: number, height: number, colour: string) => void;

function silhouette(box: Box, points: number[][], baseline: number, colour: string) {
  for (let i = 1; i < points.length; i++) {
    const [left, top] = points[i - 1];
    const [right, next] = points[i];
    for (let x = left; x < right; x++) {
      const y = Math.round(top + (next - top) * (x - left) / (right - left));
      box(x, y, 1, baseline - y, colour);
    }
  }
}

const horizons: Record<Terrain, number[][]> = {
  park: [[0,34],[28,31],[54,35],[90,30],[128,35],[151,31],[180,34]],
  hills: [[0,38],[39,31],[76,21],[114,18],[143,17],[180,12]],
  bay: [[0,32],[17,18],[29,14],[42,17],[58,29],[79,33],[104,26],[128,19],[140,20],[159,29],[180,35]],
  canal: [[0,39],[37,33],[72,38],[118,38],[150,33],[180,37]],
  table: [[0,34],[25,32],[39,15],[47,12],[113,12],[121,17],[139,30],[161,19],[180,34]],
  cliffs: [[0,21],[49,22],[65,24],[69,32],[80,40],[130,42],[159,27],[180,25]],
  mountains: [[0,31],[21,18],[36,9],[51,19],[64,23],[91,14],[107,6],[129,21],[143,20],[180,35]],
  desert: [[0,30],[21,25],[46,26],[68,16],[88,19],[118,23],[145,20],[180,32]],
  river: [[0,26],[27,33],[68,38],[105,39],[144,30],[180,28]],
  flat: [[0,36],[44,34],[93,36],[145,34],[180,36]],
};

export function drawTerrain(box: Box, world: Scene, season: PostcardSeason, night: boolean, stableLandforms = false) {
  const hill = night ? "#637f84" : season === "autumn" && !stableLandforms ? "#bfa586" : world.climate === "desert" ? "#c9ab91" : "#91b5aa";
  const foothill = night ? "#6a887d" : season === "dry" ? "#beae7e" : "#a8be9f";
  const points = horizons[world.terrain];
  silhouette(box, points, 44, hill);
  silhouette(box, points.map(([x, y]) => [x, Math.round(34 + y / 5 + (x % 9) / 3)]), 46, foothill);
  if (world.snow && season === "winter") {
    silhouette(box, points, 36, night ? "#a5b9bd" : "#e4ece5");
    silhouette(box, points.map(([x, y]) => [x, y + 3]), 40, hill);
  }
  if (world.shore) {
    box(0, 40, world.shore, 6, night ? "#577d8e" : "#83b5c3");
    for (let x = 3; x < world.shore - 7; x += 17) box(x, 41 + x % 4, 6, 1, night ? "#749aa2" : "#bfd8d5");
  }
}

export function drawLocalLife(box: Box, world: Scene, season: PostcardSeason, light: PostcardLight, seed: number) {
  const night = light === "night";
  const snow = season === "winter" && world.snow;
  const leafy = season !== "winter" || world.climate !== "temperate";
  const foliage = night ? "#637e73" : season === "spring" ? "#a6bf91" : season === "autumn" ? "#be884f" : season === "dry" ? "#a8aa72" : "#7fa27e";
  const ink = "#526961", ivory = night ? "#c4ba9e" : "#e9dec3";
  for (const x of [10 + seed % 9, 111 + seed % 11, 171]) {
    const crown = world.climate === "tropical" || world.climate === "desert";
    box(x, 37, 1, 10, ink);
    if (leafy) {
      box(x - 3, 35, 7, crown ? 2 : 5, foliage);
      box(x - 2, 33, 5, 2, foliage);
      if (crown) { box(x - 4, 37, 3, 1, foliage); box(x + 2, 37, 3, 1, foliage); }
    } else { box(x - 2, 37, 5, 1, ink); box(x - 3, 35, 1, 2, ink); }
    if (snow) box(x - 4, 46, 9, 1, "#e4ece5");
  }
  if (season === "spring" && world.climate !== "desert" && world.climate !== "tropical") {
    for (let x = 14 + seed % 9; x < 170; x += 24) {
      box(x, 53, 1, 3, "#8ca489");
      box(x - 1, 52, 3, 1, night ? "#b69ba3" : "#dfb6b9");
    }
  }
  if (world.shore) {
    box(0, 56, world.shore, 4, night ? "#557d89" : "#8bbac3");
    if (night) {
      for (let x = 12 + seed % 7; x < world.shore - 5; x += 24) {
        box(x, 58, 4, 1, "#ab9f79");
        box(x + 2, 59, 2, 1, "#889880");
      }
    }
    box(0, 55, world.shore, 1, ivory);
  }
  if (world.life === "market" || world.life === "cafe") {
    const x = 112;
    box(x, 40, 15, 2, world.accent);
    for (let offset = 1; offset < 14; offset += 4) box(x + offset, 40, 2, 2, ivory);
    box(x + 1, 42, 1, 5, ink); box(x + 13, 42, 1, 5, ink);
    box(x + 3, 45, 9, 2, ink);
    if (!night || world.life === "cafe") {
      box(x + 4, 44, 2, 1, "#e8bb73"); box(x + 8, 44, 2, 1, "#ba836b");
      box(x + 17, 43, 2, 2, "#b89679"); box(x + 17, 45, 2, 4, world.accent);
    }
  } else if (world.life === "laundry") {
    box(92, 33, 24, 1, ink);
    for (const [x, colour] of [[95, ivory], [102, world.accent], [110, "#adbbb6"]] as const) box(x, 34, 3, 4, colour);
  } else if (world.life === "garden") {
    for (const x of [32, 99, 145]) {
      box(x, 45, 5, 2, world.accent); box(x + 1, 43, 3, 2, foliage);
    }
  }
}

export function drawSeasonalMovement(box: Box, world: Scene, season: PostcardSeason, light: PostcardLight, elapsed: number, seed: number, encounter: boolean, localBloom = false) {
  const night = light === "night";
  const drift = Math.floor(elapsed / 90);
  const snow = season === "winter" && world.snow;
  const petals = localBloom;
  if (snow || petals || season === "autumn") {
    const colour = snow ? "#ecf1e7" : petals ? "#ecc2c7" : "#cf9c61";
    for (let i = 0; i < 5; i++) {
      const x = (seed % 51 + i * 31 + Math.floor(drift / 2)) % 179;
      const y = 16 + (i * 13 + drift) % 36;
      box(x, y, i % 2 + 1, 1, colour);
    }
  }
  if (world.life === "boat" || world.shore) {
    const extent = world.shore || 180;
    const x = Math.floor(elapsed / 100) % Math.max(12, extent - 12);
    if (world.life === "boat") {
      box(x, 56, 10, 2, "#5a746f");
      box(x + 2, 54, 6, 2, "#e0d1ad");
      box(x + 4, 54, 2, 1, night ? "#efc477" : world.accent);
    } else box(x, 57, 8, 1, "#bdd5d1");
  } else if (world.life === "cafe" && (light === "morning" || night)) {
    box(117 + drift % 2, 41 - drift % 6, 1, 1, "#eee0c5");
  } else if (world.life === "cyclist" && !night) {
    const x = 40 + drift % 95;
    box(x, 52, 2, 2, "#526961"); box(x + 5, 52, 2, 2, "#526961");
    box(x + 2, 50, 4, 1, world.accent); box(x + 3, 48, 1, 2, "#526961");
  }
  if (elapsed < 3600 && encounter) {
    const x = 25 + Math.floor(elapsed / 55);
    if (night) box(x, 16 + Math.floor(elapsed / 400), 3, 1, "#e9d8a4");
    else if (world.life === "birds") { box(x, 20, 2, 1, "#637e78"); box(x + 2, 21, 1, 1, "#637e78"); }
  }
}

export function postcardLocalLight(now: Date, zone: string | undefined, lat: number, lng: number): PostcardLight {
  const hour = zone
    ? Number(new Intl.DateTimeFormat("en", { timeZone: zone, hour: "numeric", hourCycle: "h23" }).format(now))
    : new Date(now.getTime() + lng * 240_000).getUTCHours();
  const sun = subsolarPoint(now.getTime());
  const radians = Math.PI / 180;
  const daylight = Math.sin(lat * radians) * Math.sin(sun.lat * radians) +
    Math.cos(lat * radians) * Math.cos(sun.lat * radians) * Math.cos((lng - sun.lng) * radians);
  if (daylight < -0.1045) return "night";
  if (daylight < 0.18) return hour < 12 ? "morning" : "evening";
  return "day";
}
