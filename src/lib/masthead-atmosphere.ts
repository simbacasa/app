import { mixSkyColour, skyPalettes, solarAtmosphere } from "./atmospheric-palette";
import { subsolarPoint } from "./solar-position";
import zoneCoordinates from "./time-zone-coordinates.json";

export const mastheadAtmospheres = ["morning", "daytime", "evening", "night"] as const;
export type MastheadAtmosphere = typeof mastheadAtmospheres[number];

export function isMastheadAtmosphere(value: string | null): value is MastheadAtmosphere {
  return mastheadAtmospheres.some(atmosphere => atmosphere === value);
}

type Coordinates = readonly number[];

// These representative locations and aliases come from IANA tzdata's zone.tab and tzdata.zi.
const locations: Record<string, Coordinates | undefined> = zoneCoordinates;

// These functions are also embedded in the pre-paint script.
function solarScenePosition(time: number, location: Coordinates, sunPosition: typeof subsolarPoint) {
  const [latitude, longitude] = location;
  const { lat, lng } = sunPosition(time);
  const radians = Math.PI / 180;
  const hourAngle = ((longitude - lng + 540) % 360) - 180;
  const declination = lat * radians;
  const altitude = Math.asin(Math.sin(latitude * radians) * Math.sin(declination)
    + Math.cos(latitude * radians) * Math.cos(declination) * Math.cos(hourAngle * radians)) / radians;
  return { hourAngle, altitude };
}

const sunsetMinutes = 210;

function resolveMastheadAtmosphere(
  now: Date,
  location: Coordinates | undefined,
  sunPosition: typeof subsolarPoint,
  scenePosition: typeof solarScenePosition,
  eveningMinutes: number,
): MastheadAtmosphere {
  const hour = now.getHours();
  if (location) {
    const time = now.getTime();
    const { altitude, hourAngle } = scenePosition(time, location, sunPosition);
    if (altitude <= 2) {
      // Look back for daylight above the sunset threshold. This also keeps
      // the evening scene going past midnight at higher latitudes.
      for (let minutes = eveningMinutes; minutes > 0; minutes -= 15) {
        if (scenePosition(time - minutes * 60_000, location, sunPosition).altitude > 2) return "evening";
      }
    }
    if (altitude <= -7 || (hourAngle >= 0 && altitude <= 2)) return "night";
    if (hourAngle >= 0) return "daytime";
    return altitude <= 8 || hour < 11 ? "morning" : "daytime";
  }
  const minute = hour * 60 + now.getMinutes();
  if (minute >= 17 * 60 + eveningMinutes || hour < 6) return "night";
  if (hour >= 17) return "evening";
  if (hour >= 11) return "daytime";
  return "morning";
}

export function localMastheadAtmosphere(
  now = new Date(),
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
): MastheadAtmosphere {
  return resolveMastheadAtmosphere(now, locations[timeZone], subsolarPoint, solarScenePosition, sunsetMinutes);
}

// Both the first paint and the live updates use the same atmosphere rules.
export const mastheadBootstrap = `document.documentElement.dataset.homeAtmosphere=(${resolveMastheadAtmosphere})(new Date(),(${JSON.stringify(locations)})[Intl.DateTimeFormat().resolvedOptions().timeZone],(${subsolarPoint}),(${solarScenePosition}),${sunsetMinutes});`;

export const livingSkyStops = [
  { label: "Sunrise", hour: 6, palette: "sunrise", brightness: .91, saturation: .67, warmth: .17, night: 0 },
  { label: "Morning", hour: 9, palette: "morning", brightness: 1, saturation: .75, warmth: .1, night: 0 },
  { label: "Daytime", hour: 13, palette: "day", brightness: 1.04, saturation: .79, warmth: .02, night: 0 },
  { label: "Sunset", hour: 18, palette: "sunset", brightness: .86, saturation: .66, warmth: .24, night: 0 },
  { label: "Blue hour", hour: 20, palette: "twilight", brightness: .71, saturation: .59, warmth: .06, night: .56 },
  { label: "Night", hour: 23, palette: "night", brightness: .58, saturation: .55, warmth: 0, night: 1 },
] as const;

export function livingSkyAtHour(hour: number) {
  const night = livingSkyStops[5];
  const stops = [{ ...night, hour: 3.5 }, ...livingSkyStops, { ...night, hour: 24 }];
  const time = Math.max(3.5, Math.min(24, hour));
  const index = Math.max(1, stops.findIndex(stop => stop.hour >= time));
  const from = stops[index - 1];
  const to = stops[index];
  const fraction = (time - from.hour) / (to.hour - from.hour);
  const eased = fraction * fraction * (3 - 2 * fraction);
  const mix = (a: number, b: number) => a + (b - a) * eased;
  return {
    palette: skyPalettes[from.palette].map((colour, i) => mixSkyColour(colour, skyPalettes[to.palette][i], eased)),
    brightness: mix(from.brightness, to.brightness),
    saturation: mix(from.saturation, to.saturation),
    warmth: mix(from.warmth, to.warmth),
    night: mix(from.night, to.night),
    evening: mix(from.hour >= 18 && from.hour <= 20 ? 1 : 0, to.hour >= 18 && to.hour <= 20 ? 1 : 0),
    dawn: mix(from.hour === 6 || from.hour === 9 ? 1 : 0, to.hour === 6 || to.hour === 9 ? 1 : 0),
  };
}

export function localLivingSky(now = new Date(), timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const location = locations[timeZone];
  if (!location) return livingSkyAtHour(now.getHours() + now.getMinutes() / 60);
  const { altitude, hourAngle } = solarScenePosition(now.getTime(), location, subsolarPoint);
  // Blend east and west grades when the sun is near its daily turning point,
  // including when it stays low at high latitudes.
  const dawnHour = altitude < -17 ? 3.5 : altitude < -8 ? 3.5 + (altitude + 17) / 9 * 1.2
    : altitude < 0 ? 4.7 + (altitude + 8) / 8 * 1.3
      : altitude < 12 ? 6 + altitude / 12 * 3 : 9 + Math.min(1, (altitude - 12) / 16) * 4;
  const duskHour = altitude < -17 ? 23 : altitude < -8 ? 23 - (altitude + 17) / 9 * 3
    : altitude < 2 ? 20 - (altitude + 8) / 10 * 2 : 18 - Math.min(1, (altitude - 2) / 26) * 5;
  const dawn = livingSkyAtHour(dawnHour);
  const dusk = livingSkyAtHour(duskHour);
  const mix = (key: "brightness" | "saturation" | "warmth" | "night" | "dawn" | "evening") =>
    dawn[key] + (dusk[key] - dawn[key]) * Math.max(0, Math.min(1, Math.sin(hourAngle * Math.PI / 180) + .5));
  return {
    palette: solarAtmosphere(altitude, hourAngle),
    brightness: mix("brightness"), saturation: mix("saturation"), warmth: mix("warmth"),
    night: mix("night"), dawn: mix("dawn"), evening: mix("evening"),
  };
}
