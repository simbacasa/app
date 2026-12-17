import { cityArtwork } from "./city-registry";
import { localScenery, postcardMonth, postcardSeason, regionalScenery } from "./postcard-world";

export const reviewSeasonLabels = ["Local date", "Spring", "Summer", "Autumn", "Winter"] as const;

export function representativePostcardSeason(name: string, country: string, lat: number, lng: number, period: number, today = new Date()) {
  const city = cityArtwork(name, country, lat, lng);
  const climate = (localScenery[city.art] ?? regionalScenery(country, lat)).climate;
  const representativeMonth = [4, 7, 10, 1][period - 1];
  if (!representativeMonth) {
    return { date: today, month: postcardMonth(today, city.zone, lng), season: postcardSeason(today, city.zone, lat, lng, climate, city.landmark ? city.art : undefined) };
  }
  const month = ((representativeMonth - 1 + (lat < 0 ? 6 : 0)) % 12) + 1;
  const date = new Date(Date.UTC(today.getUTCFullYear(), month - 1, name === "Kyoto" && month === 4 ? 5 : 15, 12));
  return { date, month, season: postcardSeason(date, city.zone, lat, lng, climate, city.landmark ? city.art : undefined) };
}

export function postcardSeasonLabel(city: string, season: ReturnType<typeof postcardSeason>) {
  if (season === "lush") return city === "Lima" ? "Coastal mist" : city === "Marrakech" ? "Cooler season" : "Lusher season";
  if (season === "dry") return city === "Lima" ? "Brighter coastal season" : "Drier season";
  return season[0].toUpperCase() + season.slice(1);
}
