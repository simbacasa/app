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
