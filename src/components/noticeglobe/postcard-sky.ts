import { subsolarPoint } from "./atmosphere";
import type { PixelBox } from "./city-cultural-art";
import type { Climate, PostcardLight, PostcardSeason } from "./postcard-world";

import { mixSkyColour as mix, skyPalettes as palettes, solarAtmosphere } from "@/lib/atmospheric-palette";

const previews = { morning: palettes.sunrise, day: palettes.day, evening: palettes.sunset, night: palettes.night };
const seasonalTint: Partial<Record<PostcardSeason, string>> = {
  spring: "#dbbbd4", autumn: "#eac9a5", winter: "#b7b9d1", lush: "#a9cfce", dry: "#edd1ac",
};

export function postcardSky(now: Date, lat: number, lng: number, season: PostcardSeason, climate: Climate, lighting?: PostcardLight) {
  let palette: readonly [string, string, string];
  if (lighting) {
    palette = previews[lighting];
  } else {
    const sun = subsolarPoint(now.getTime());
    const radians = Math.PI / 180;
    const hourAngle = ((lng - sun.lng + 540) % 360) - 180;
    const height = Math.sin(lat * radians) * Math.sin(sun.lat * radians)
      + Math.cos(lat * radians) * Math.cos(sun.lat * radians) * Math.cos(hourAngle * radians);
    const elevation = Math.asin(Math.max(-1, Math.min(1, height))) / radians;
    palette = solarAtmosphere(elevation, hourAngle);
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
