import type { PixelBox } from "./city-cultural-art";
import type { Climate, PostcardLight, PostcardSeason } from "./postcard-world";

type Palette = readonly [sky: string, horizon: string, foliage: string, shade: string, accent: string];
const seasonal: Record<PostcardSeason, Palette> = {
  spring: ["#b2d8d1", "#d0dfc8", "#8baa78", "#678a71", "#e2a8b2"],
  summer: ["#a9ced5", "#e3dcb3", "#73946b", "#577d64", "#dbbd79"],
  autumn: ["#bdccc8", "#e0ccae", "#be8e62", "#916c56", "#d8aa70"],
  winter: ["#a7c3d1", "#d3dadd", "#80978a", "#607d77", "#d5deda"],
  lush: ["#a4c8cb", "#c5d5ba", "#809d73", "#527c65", "#b9c68a"],
  dry: ["#b4d2d3", "#e2d4b7", "#a9a575", "#7d8a65", "#cca573"],
};

const skyShades = new Set(["#acd5dd", "#b9d1cc", "#bfd3ca", "#c6d6c6", "#a8d1d6", "#c5d6dc", "#b4d7da", "#e1c4aa", "#d4dfcb", "#c5dcd5"]);
const milder = (climate: Climate) => climate === "mediterranean" || climate === "desert";

const twilight: Record<Exclude<PostcardLight, "day">, readonly [string, string]> = {
  morning: ["#bdd4d6", "#ece0b9"],
  evening: ["#a99fac", "#e7bb9c"],
  night: ["#38566c", "#577684"],
};
const twilightShades = new Set([
  "#c4d9d4", "#cadcd2", "#d4dfcb", "#e0e1c4", "#ebe0bd", "#caa8b0", "#d1aeb0",
  "#d9b6ab", "#e3c0ae", "#ebcab2", "#d9bdb0", "#c9dbd8", "#d9b3a5", "#c8dcd3",
  "#405d72", "#466476", "#4e6c79", "#456577", "#39566d", "#567589",
]);

function skyBlend(from: string, to: string, step: number) {
  return "#" + [1, 3, 5].map(i => {
    const start = parseInt(from.slice(i, i + 2), 16);
    const end = parseInt(to.slice(i, i + 2), 16);
    return Math.round(start + (end - start) * step).toString(16).padStart(2, "0");
  }).join("");
}

export function seasonalSky(box: PixelBox, light: PostcardLight, season: PostcardSeason, climate: Climate, polish = true): PixelBox {
  const [daySky, dayHorizon] = seasonal[season];
  const [sky, horizon] = light === "day"
    ? [milder(climate) && season === "winter" ? "#b6cbd0" : daySky, dayHorizon]
    : twilight[light];
  const bands = Array.from({ length: 10 }, (_, index) => skyBlend(sky, horizon, index / 9));
  return (x, y, w, h, shade) => {
    const skyBand = x === 0 && w === 270 && (skyShades.has(shade) || (polish && twilightShades.has(shade)));
    if (!skyBand || (!polish && light !== "day")) {
      box(x, y, w, h, shade);
      return;
    }
    if (!polish) {
      box(x, y, w, h, y > 0 ? horizon : sky);
      if (shade === "#acd5dd") box(0, 29, w, 31, horizon);
      return;
    }
    const bottom = y + h;
    for (let row = y; row < bottom;) {
      const band = Math.floor(row / 5);
      const next = Math.min(bottom, (band + 1) * 5);
      box(x, row, w, next - row, bands[Math.min(band, bands.length - 1)]);
      row = next;
    }
  };
}

type PlantSite = readonly [x: number, ground: number, kind: "deciduous" | "blossom" | "evergreen" | "tropical"];
const gardens: Record<string, readonly PlantSite[]> = {
  Berlin: [[67, 72, "deciduous"], [214, 72, "deciduous"]],
  Kyoto: [[91, 71, "blossom"]],
  "Reykjavík": [[80, 68, "deciduous"]],
  Bali: [[173, 71, "tropical"]],
  "Cape Town": [[146, 70, "evergreen"]],
  Sydney: [[96, 68, "evergreen"]],
  "Los Angeles": [[109, 67, "evergreen"]],
};

export function seasonalGardens(box: PixelBox, city: string, light: PostcardLight, season: PostcardSeason, snowy: boolean) {
  const night = light === "night";
  for (const [x, ground, kind] of gardens[city] ?? []) {
    const deciduous = kind === "deciduous" || kind === "blossom";
    const bare = deciduous && season === "winter";
    const lush = season === "summer" || season === "lush";
    const [,, foliage, shade] = seasonal[!deciduous && (season === "autumn" || season === "winter") ? "dry" : season];
    const bark = night ? "#667873" : "#877866";
    box(x, ground - 17, 2, 17, bark);
    box(x - 4, ground - 15, 5, 1, bark);
    box(x + 1, ground - 19, 5, 1, bark);
    box(x - 4, ground - 19, 1, 5, bark);
    box(x + 5, ground - 23, 1, 5, bark);
    if (!bare) {
      const crown = kind === "blossom" && season === "spring" ? "#dfa2b5" : night ? "#7a9483" : foliage;
      const shadow = night ? "#547270" : shade;
      box(x - 6, ground - 24, 13, 9, shadow);
      box(x - 4, ground - 27, 9, 8, crown);
      box(x - (lush ? 8 : 6), ground - 22, lush ? 17 : 13, 6, crown);
      box(x - 3, ground - 17, 8, 2, shadow);
      if (season === "spring" && deciduous) {
        const bloom = kind === "blossom" ? "#f0bec8" : "#debdac";
        box(x - 5, ground - 22, 3, 2, bloom);
        box(x + 2, ground - 25, 2, 2, bloom);
        box(x + 3, ground - 19, 2, 1, bloom);
      }
    }
    if (bare && snowy) {
      box(x - 7, ground - 1, 15, 2, night ? "#a5b6b9" : "#e4e6df");
      box(x - 5, ground - 2, 9, 1, night ? "#b5c3c4" : "#edf0e5");
    } else if (deciduous && season === "autumn") {
      const leaves = night ? "#9a7f68" : "#c68e5e";
      box(x - 7, ground, 4, 1, leaves);
      box(x + 3, ground + 1, 4, 1, leaves);
      box(x + 8, ground - 1, 2, 1, leaves);
    } else {
      box(x - 4, ground - 1, 11, 1, night ? "#607d76" : "#a8a988");
    }
  }
}

type Frontage = readonly [x: number, base: number, width: number, height: number];

export function seasonalFrontage(box: PixelBox, frontage: Frontage, light: PostcardLight,
  season: PostcardSeason, climate: Climate, snowy: boolean, city: string) {
  const [x, base, width, height] = frontage;
  const night = light === "night";
  const mild = milder(climate);
  const [, , foliage, shade, accent] = seasonal[season === "autumn" && mild ? "dry" : season];
  const corner = x + 2;
  const plant = night ? "#779184" : foliage;
  const shadow = night ? "#56716c" : shade;
  const bloom = night ? "#b98e99" : city === "Kyoto" && season === "spring" ? "#e6a4b9" : accent;
  if (season === "winter" && !mild) {
    // Bare stems and a little settling snow along real façade edges.
    box(corner + 1, base - 7, 1, 6, shadow);
    box(corner - 1, base - 6, 2, 1, shadow);
    box(corner + 2, base - 8, 2, 1, shadow);
    if (snowy) {
      box(x + 2, base - height - 1, width - 4, 1, night ? "#a3b8bd" : "#e4e6dc");
      box(x + 1, base - 1, Math.min(12, width - 2), 1, night ? "#a5b7ba" : "#e4e5d8");
    }
    return;
  }
  if (climate === "desert") {
    // Evergreen and irrigated courtyard planting, kept sparse at the coast.
    box(corner + 1, base - 7, 2, 6, shadow);
    box(corner - 1, base - 6, 2, 2, plant);
    box(corner + 3, base - 8, 2, 3, plant);
  } else {
    const full = season === "summer" || season === "lush";
    box(corner, base - (full ? 8 : 6), full ? 7 : 5, full ? 5 : 3, plant);
    box(corner + 1, base - (full ? 9 : 7), full ? 5 : 3, 2, plant);
    box(corner + 1, base - 3, 3, 2, shadow);
    if (season === "spring") {
      box(corner + 1, base - 7, 2, 2, bloom);
      box(corner + 4, base - 5, 1, 1, bloom);
      box(x + width - 9, base - 3, 6, 1, shadow);
      box(x + width - 8, base - 4, 2, 1, bloom);
      box(x + width - 5, base - 4, 2, 1, city === "Amsterdam" && !night ? "#e5bd75" : bloom);
    }
    if (season === "autumn" && !mild) {
      box(corner + 5, base - 1, 3, 1, night ? "#997f67" : "#c79868");
      box(corner + 11, base - 2, 2, 1, night ? "#927c67" : "#b9805b");
    }
  }
  box(corner, base - 2, 5, 2, night ? "#8f8072" : "#ae9276");
}

const rainyCities = new Set(["Bangkok", "Bali", "Mumbai"]);
export function seasonalMotion(box: PixelBox, city: string, season: PostcardSeason, light: PostcardLight, elapsed: number, snowy: boolean, finishing = false) {
  const progress = (elapsed - 14_500) / 2_500;
  if (progress <= 0 || progress >= 1) return;
  const rain = season === "lush" && rainyCities.has(city);
  const snow = season === "winter" && snowy;
  const petals = season === "spring" && city === "Kyoto";
  if (!rain && !snow && !petals && (season !== "autumn" || !["Berlin", "Kyoto", "Reykjavík"].includes(city))) return;
  const colour = rain ? (light === "night" ? "#8298a1" : "#a8bfbd")
    : snow ? "#d9e3dd" : petals ? "#dda6b4" : "#bc9066";
  const enhancedSnow = snow && finishing && hasWinterFinishing(city);
  const start = city === "Kyoto" ? 114 : enhancedSnow ? 112 : 137;
  for (let i = 0; i < (rain ? 5 : enhancedSnow ? 5 : 3); i++) {
    const t = (progress + i * .24) % 1;
    const drift = rain ? -12 * t : 5 * Math.sin(t * Math.PI);
    box(start + i * 13 + Math.round(drift), 23 + Math.round((rain ? 31 : 25) * t), 1, rain ? 3 : 1, colour);
  }
}

// Individual snowbanks sit on a verge or pavement. No treatment is applied to water or the whole walking lane.
const winterVerge: Record<string, readonly (readonly [number, number, number])[]> = {
  Berlin: [[9, 70, 19], [73, 71, 16], [144, 71, 12], [212, 72, 17], [245, 70, 14]],
  Munich: [[13, 69, 13], [54, 69, 11], [88, 70, 16]],
  Reykjavík: [[10, 70, 12], [79, 71, 19], [121, 71, 12]],
  Seoul: [[14, 71, 17], [59, 71, 12], [99, 72, 13]],
  "New York": [[10, 73, 12], [48, 73, 15], [77, 73, 11]],
};

export const hasWinterFinishing = (city: string) => Object.hasOwn(winterVerge, city);

export function winterFinish(box: PixelBox, city: string, light: PostcardLight, fronts: readonly Frontage[]) {
  if (!hasWinterFinishing(city)) return;
  const night = light === "night";
  const top = night ? "#bac9ca" : "#e6e9df";
  const edge = night ? "#8fa7af" : "#cbd8d4";
  for (const [x, y, width] of winterVerge[city]) {
    box(x, y, width, 1, edge);
    box(x + 2, y - 1, width - 5, 1, top);
    box(x + 4, y - 2, Math.floor(width / 3), 1, top);
  }
  for (const [x, base, width, height] of fronts) {
    if (city === "Berlin" || city === "Reykjavík") continue; // Their custom roof silhouettes already carry frost.
    box(x + 2, base - height - 2, Math.min(7, width - 4), 1, top);
    box(x + width - 7, base - height - 1, 4, 1, edge);
  }
}
