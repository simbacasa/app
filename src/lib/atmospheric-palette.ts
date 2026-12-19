type Palette = readonly [upper: string, horizon: string, cloud: string];

export const skyPalettes = {
  sunrise: ["#b5b9cf", "#f6ca96", "#ece0dc"],
  morning: ["#9fbfd2", "#f6e3bd", "#f1e7d4"],
  day: ["#92bfc9", "#d1e4d9", "#dfece7"],
  sunset: ["#b0a0b9", "#f1c0a1", "#ebd6de"],
  twilight: ["#7f8bae", "#c4a5bd", "#cbc1d8"],
  night: ["#455a78", "#788ba9", "#a9b5ce"],
} as const satisfies Record<string, Palette>;

type SkyStop = readonly [elevation: number, palette: Palette];

const rising: readonly SkyStop[] = [
  [-17, skyPalettes.night], [-9, skyPalettes.twilight], [0, skyPalettes.sunrise], [12, skyPalettes.morning], [28, skyPalettes.day],
];
const setting: readonly SkyStop[] = [
  [-17, skyPalettes.night], [-8, skyPalettes.twilight], [2, skyPalettes.sunset], [28, skyPalettes.day],
];

export function mixSkyColour(from: string, to: string, amount: number) {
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
  return [mixSkyColour(from[0], to[0], eased), mixSkyColour(from[1], to[1], eased), mixSkyColour(from[2], to[2], eased)];
}


export function solarAtmosphere(elevation: number, hourAngle: number) {
  const direction = Math.sin(hourAngle * Math.PI / 180);
  if (direction <= -.5) return paletteAt(rising, elevation);
  if (direction >= .5) return paletteAt(setting, elevation);
  const dawn = paletteAt(rising, elevation);
  const dusk = paletteAt(setting, elevation);
  const weight = direction + .5;
  return [
    mixSkyColour(dawn[0], dusk[0], weight),
    mixSkyColour(dawn[1], dusk[1], weight),
    mixSkyColour(dawn[2], dusk[2], weight),
  ] as const;
}
