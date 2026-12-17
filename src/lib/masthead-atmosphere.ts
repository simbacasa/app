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

// Keep this resolver and the solar calculation self-contained for the pre-paint script.
function resolveMastheadAtmosphere(now: Date, location: Coordinates | undefined, sunPosition: typeof subsolarPoint): MastheadAtmosphere {
  const hour = now.getHours();
  if (location) {
    const [latitude, longitude] = location;
    const { lat, lng } = sunPosition(now.getTime());
    const radians = Math.PI / 180;
    const hourAngle = ((longitude - lng + 540) % 360) - 180;
    const declination = lat * radians;
    const altitude = Math.asin(Math.sin(latitude * radians) * Math.sin(declination)
      + Math.cos(latitude * radians) * Math.cos(declination) * Math.cos(hourAngle * radians)) / radians;

    if (altitude <= -7) return "night";
    // Start the sunset palette just before sunset and hold it through twilight.
    if (hourAngle >= 0) return altitude <= 2 ? "evening" : "daytime";
    return altitude <= 8 || hour < 11 ? "morning" : "daytime";
  }
  if (hour >= 21 || hour < 6) return "night";
  if (hour >= 17) return "evening";
  if (hour >= 11) return "daytime";
  return "morning";
}

export function localMastheadAtmosphere(
  now = new Date(),
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
): MastheadAtmosphere {
  return resolveMastheadAtmosphere(now, locations[timeZone], subsolarPoint);
}

// Both the first paint and the live updates use the same atmosphere rules.
export const mastheadBootstrap = `document.documentElement.dataset.homeAtmosphere=(${resolveMastheadAtmosphere})(new Date(),(${JSON.stringify(locations)})[Intl.DateTimeFormat().resolvedOptions().timeZone],(${subsolarPoint}));`;
