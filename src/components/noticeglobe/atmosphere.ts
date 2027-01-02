import { project, radians, type View } from "./projection";

export type GlobeAtmosphere = "original" | "daylight" | "thread";

export { subsolarPoint } from "@/lib/solar-position";

const travelMs = 30_000;
const restMs = 8_000;
const trailSteps = 21;

export function threadPoints(elapsed: number, view: View) {
  const journey = Math.floor(elapsed / (travelMs + restMs));
  const progress = (elapsed % (travelMs + restMs)) / travelMs;
  if (progress >= 1) return [];
  return Array.from({ length: trailSteps }, (_, index) => {
    const age = (trailSteps - 1 - index) / (trailSteps - 1);
    const t = progress - age * .043;
    const longitude = journey * 137.5 + t * 360;
    const latitude = 22 * Math.sin((longitude + 49) * radians)
      + 7 * Math.sin((2 * longitude - 31) * radians);
    const fade = Math.max(0, Math.min(1, t / .045, (1 - progress) / .07));
    return { ...project(latitude, longitude, view), alpha: fade * (1 - age) ** 1.5 };
  });
}

/** The start of the rest before the star's next journey. */
export const nextJourney = (elapsed: number) => Math.floor(elapsed / (travelMs + restMs)) * (travelMs + restMs) + travelMs;

export type GlobeNight = "previous" | "baseline" | "refined";

const lightCount = 21;
const nightPoints = Array.from({ length: lightCount }, (_, index) => ({
  lat: Math.asin(1 - 2 * (index + .5) / lightCount) / radians,
  lng: (index * 137.507764 + 32) % 360,
}));

export function nightLights(view: View, sun: View, brightness = .86) {
  return nightPoints.flatMap(({ lat, lng }, index) => {
    const point = project(lat, lng, view);
    const elevation = project(lat, lng, sun).z;
    const edgeFade = Math.max(0, Math.min(1, (point.z - .12) / .22));
    const nightFade = Math.max(0, Math.min(1, (-elevation - .08) / .35));
    const opacity = edgeFade * nightFade * brightness;
    return opacity > 0 ? [{ ...point, index, opacity }] : [];
  });
}
