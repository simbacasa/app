import type { GlobeNight } from "./atmosphere";

export const radians = Math.PI / 180;
export const globeSize = 216;
export const baseRadius = 101;
/** `zoom` brings the land closer inside the same round globe. Without it the whole side of the earth shows. */
export type View = { lat: number; lng: number; zoom?: number };

export function project(lat: number, lng: number, view: View) {
  const phi = lat * radians;
  const delta = (lng - view.lng) * radians;
  const tilt = view.lat * radians;
  const x = Math.cos(phi) * Math.sin(delta);
  const y = Math.cos(tilt) * Math.sin(phi) - Math.sin(tilt) * Math.cos(phi) * Math.cos(delta);
  const z = Math.sin(tilt) * Math.sin(phi) + Math.cos(tilt) * Math.cos(phi) * Math.cos(delta);
  const scale = baseRadius / globeSize;
  return { x: .5 + x * scale, y: .5 - y * scale, z };
}

/** A pin is discoverable only while its geographic point is in front of the globe. */
export function projectVisibleDestination(lat: number, lng: number, view: View) {
  const point = project(lat, lng, view);
  if (point.z <= .035) return undefined;
  if (!view.zoom || view.zoom === 1) return point;
  const x = (point.x - .5) * view.zoom, y = (point.y - .5) * view.zoom;
  return Math.hypot(x, y) < baseRadius / globeSize * .97 ? { x: .5 + x, y: .5 + y, z: point.z } : undefined;
}

const palettes = {
  current: {
    ocean: [[35, 98, 110], [75, 146, 164], [112, 176, 194], [143, 196, 211], [165, 211, 223]],
    land: [[36, 91, 74], [75, 125, 83], [112, 157, 98], [153, 180, 118], [185, 200, 139]],
  },
  pastel: {
    ocean: [[0, 82, 83], [103, 158, 175], [119, 179, 187], [149, 196, 209], [169, 213, 222]],
    land: [[0, 82, 83], [106, 151, 129], [133, 173, 147], [157, 192, 162], [182, 209, 179]],
  },
};

export type GlobePalette = keyof typeof palettes | "flat" | "rim";
const flatColours = {
  land: [[182, 209, 179], [174, 202, 172]],
  ocean: [[169, 213, 222], [161, 206, 216]],
  grid: [[163, 209, 219], [155, 202, 213]],
  outline: [0, 82, 83],
};

export function drawGlobe(ctx: CanvasRenderingContext2D, mask: Uint8ClampedArray, view: View, frame: ImageData, palette: GlobePalette = "rim", sun?: View, nightStyle: GlobeNight = "refined") {
  const legacy = palette === "current" || palette === "pastel" ? palettes[palette] : null;
  const tilt = view.lat * radians;
  const st = Math.sin(tilt), ct = Math.cos(tilt);
  const radius = baseRadius;
  const zoom = view.zoom ?? 1;
  const line = .24 / zoom;
  const data = frame.data;
  const oceanNight = nightStyle === "previous" ? [26, 24, 16] : [45, 37, 26];
  const landNight = nightStyle === "previous" ? [30, 25, 14] : [45, 34, 24];
  const refined = nightStyle === "refined";
  const oceanTarget = [99, 141, 167];
  const landTarget = [121, 157, 145];
  const light = sun ? project(sun.lat, sun.lng, view) : null;
  const sx = light ? (light.x - .5) * globeSize / radius : 0;
  const sy = light ? (.5 - light.y) * globeSize / radius : 0;
  for (let y = 0; y < globeSize; y++) {
    const down = (globeSize / 2 - y - .5) / radius, py = down / zoom;
    for (let x = 0; x < globeSize; x++) {
      const across = (x + .5 - globeSize / 2) / radius, px = across / zoom;
      const offset = (y * globeSize + x) * 4;
      const squared = across * across + down * down;
      if (squared > 1) { data[offset + 3] = 0; continue; }
      const z = Math.sqrt(1 - px * px - py * py);
      const lat = Math.asin(py * ct + z * st) / radians;
      const lon = Math.atan2(px, z * ct - py * st) / radians + view.lng;
      const u = Math.floor((((lon + 180) % 360 + 360) % 360) * 2);
      const v = Math.max(0, Math.min(359, Math.floor((90 - lat) * 2)));
      let isLand = mask[(v * 720 + u) * 4] > 128;
      if (zoom > 1.5) {
        // Closer up one point of the land picture covers several of ours. In between them coasts run smoothly.
        const mx = (((lon + 180) % 360 + 360) % 360) * 2 - .5, my = Math.max(0, Math.min(358.999, (90 - lat) * 2 - .5));
        const x0 = Math.floor(mx), y0 = Math.floor(my), fx = mx - x0, fy = my - y0;
        const land = (column: number, row: number) => mask[(row * 720 + (column + 720) % 720) * 4];
        isLand = (land(x0, y0) * (1 - fx) + land(x0 + 1, y0) * fx) * (1 - fy) + (land(x0, y0 + 1) * (1 - fx) + land(x0 + 1, y0 + 1) * fx) * fy > 128;
      }
      const coast = squared > .965;
      const grid = !isLand && (Math.abs(lat - Math.round(lat / 30) * 30) < line || Math.abs(lon - Math.round(lon / 30) * 30) < line);
      if (legacy) {
        const lighting = .47 * z - .29 * across + .23 * down + .34;
        const level = Math.max(1, Math.min(4, Math.floor(lighting * 5 + ((x + y) % 2) * .28) - Number(grid)));
        data.set((isLand ? legacy.land : legacy.ocean)[coast ? 0 : level], offset);
      } else {
        const rim = palette === "rim" && squared > .91 && across - down > -.25 ? 1 : 0;
        data.set(coast ? flatColours.outline : (isLand ? flatColours.land : grid ? flatColours.grid : flatColours.ocean)[rim], offset);
      }
      if (light && !coast) {
        const elevation = px * sx + py * sy + z * light.z;
        const twilight = Math.max(0, Math.min(1, refined
          ? (.02625 - elevation) / .1125
          : (.045 - elevation) / .15));
        const night = twilight * twilight * (3 - 2 * twilight);
        const tint = isLand ? landNight : oceanNight;
        if (refined) {
          const base = (isLand ? flatColours.land : flatColours.ocean)[0];
          const target = isLand ? landTarget : oceanTarget;
          for (let channel = 0; channel < 3; channel++) {
            // Keep the grid and the existing rim's small tonal differences.
            data[offset + channel] += night * (target[channel] - base[channel]);
          }
        } else {
          data[offset] -= night * tint[0];
          data[offset + 1] -= night * tint[1];
          data[offset + 2] -= night * tint[2];
        }
      }
      data[offset + 3] = 255;
    }
  }
  ctx.putImageData(frame, 0, 0);
}
