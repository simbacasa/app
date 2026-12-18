import { subsolarPoint } from "./atmosphere";
import type { PixelBox } from "./city-cultural-art";
import type { Climate, PostcardLight, PostcardSeason } from "./postcard-world";

type Palette = readonly [upper: string, horizon: string, cloud: string];

const palettes = {
  sunrise: ["#b5b9cf", "#f6ca96", "#ece0dc"],
  morning: ["#9fbfd2", "#f6e3bd", "#f1e7d4"],
  day: ["#92bfc9", "#d1e4d9", "#dfece7"],
  sunset: ["#b0a0b9", "#f1c0a1", "#ebd6de"],
  twilight: ["#7f8bae", "#c4a5bd", "#cbc1d8"],
  night: ["#455a78", "#788ba9", "#a9b5ce"],
} as const satisfies Record<string, Palette>;

type SkyStop = readonly [elevation: number, palette: Palette];

const rising: readonly SkyStop[] = [
  [-17, palettes.night], [-9, palettes.twilight], [0, palettes.sunrise], [12, palettes.morning], [28, palettes.day],
];
const setting: readonly SkyStop[] = [
  [-17, palettes.night], [-8, palettes.twilight], [2, palettes.sunset], [28, palettes.day],
];

const previews = { morning: palettes.sunrise, day: palettes.day, evening: palettes.sunset, night: palettes.night };
const seasonalTint: Partial<Record<PostcardSeason, string>> = {
  spring: "#dbbbd4", autumn: "#eac9a5", winter: "#b7b9d1", lush: "#a9cfce", dry: "#edd1ac",
};

function mix(from: string, to: string, amount: number) {
  return "#" + [1, 3, 5].map(i => {
    const start = parseInt(from.slice(i, i + 2), 16);
    const end = parseInt(to.slice(i, i + 2), 16);
    return Math.round(start + (end - start) * amount).toString(16).padStart(2, "0");
  }).join("");
}

function paletteAt(stops: readonly SkyStop[], elevation: number): Palette {
  const index = stops.findIndex(([angle]) => angle >= elevation);
  if (index < 0) return stops[stops.length - 1][1];
  if (index === 0) return stops[0][1];
  const [lower, from] = stops[index - 1];
  const [upper, to] = stops[index];
  const progress = (elevation - lower) / (upper - lower);
  const eased = progress * progress * (3 - 2 * progress);
  return [mix(from[0], to[0], eased), mix(from[1], to[1], eased), mix(from[2], to[2], eased)];
}

export function postcardSky(now: Date, lat: number, lng: number, season: PostcardSeason, climate: Climate, lighting?: PostcardLight) {
  let palette: Palette;
  if (lighting) {
    palette = previews[lighting];
  } else {
    const sun = subsolarPoint(now.getTime());
    const radians = Math.PI / 180;
    const hourAngle = ((lng - sun.lng + 540) % 360) - 180;
    const height = Math.sin(lat * radians) * Math.sin(sun.lat * radians)
      + Math.cos(lat * radians) * Math.cos(sun.lat * radians) * Math.cos(hourAngle * radians);
    const elevation = Math.asin(Math.max(-1, Math.min(1, height))) / radians;
    const direction = Math.sin(hourAngle * radians);
    if (direction <= -.5) palette = paletteAt(rising, elevation);
    else if (direction >= .5) palette = paletteAt(setting, elevation);
    else {
      // High-latitude days can stay near the horizon at noon or midnight.
      // Blend the two curves there instead of jumping between them.
      const dawn = paletteAt(rising, elevation);
      const dusk = paletteAt(setting, elevation);
      const weight = direction + .5;
      palette = [mix(dawn[0], dusk[0], weight), mix(dawn[1], dusk[1], weight), mix(dawn[2], dusk[2], weight)];
    }
  }
  const [upper, horizon, cloud] = palette;
  const tint = seasonalTint[season];
  const climateTint = climate === "tropical" ? "#a4c9cf" : climate === "cold" ? "#b9b3d2" : null;
  return {
    upper: climateTint ? mix(upper, climateTint, .025) : upper,
    horizon: tint ? mix(horizon, tint, .045) : horizon,
    cloud,
    cloudEdge: mix(cloud, upper, .18),
  };
}

export type PostcardSky = ReturnType<typeof postcardSky>;

export function paintPostcardSky(box: PixelBox, width: number, height: number, horizonAt: number, sky: PostcardSky) {
  const bands = 12;
  for (let band = 0; band < bands; band++) {
    const y = Math.round(band * horizonAt / bands);
    const bottom = band === bands - 1 ? height : Math.round((band + 1) * horizonAt / bands);
    box(0, y, width, bottom - y, mix(sky.upper, sky.horizon, band / (bands - 1)));
  }
}
