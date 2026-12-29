import { countryName } from "./explore-locations";
import { words, type PlaceSuggestion } from "./geo";
import { configuredDestinations } from "./noticeglobe-destination-rules";

/** South, west, north, east. */
type Box = readonly [number, number, number, number];
type Region = { name: string; country: string; aliases?: readonly string[]; boxes: readonly Box[] };

/**
 * Islands and holiday regions people search for by name. Geoapify often misses them
 * ("Crete" gives Romania), and only we can tell which homes are inside.
 * Only places in the region's own country count, so a box may cross a border or open sea.
 */
const regions: readonly Region[] = [
  { name: "Algarve", country: "PT", boxes: [[36.9, -9.05, 37.48, -7.35]] },
  { name: "Alentejo", country: "PT", aliases: ["Alentejo Region"], boxes: [
    [37.48, -8.95, 38.5, -6.9], [38.5, -8.5, 38.85, -6.9], [38.85, -8.15, 39.4, -6.9], [39.4, -8, 39.63, -7.2]] },
  { name: "Madeira", country: "PT", boxes: [[32.3, -17.4, 33.2, -16.2]] },
  { name: "Azores", country: "PT", aliases: ["Açores"], boxes: [[36.8, -31.4, 39.9, -24.9]] },

  { name: "Mallorca", country: "ES", aliases: ["Majorca"], boxes: [[39.1, 2.3, 40, 3.5]] },
  { name: "Menorca", country: "ES", aliases: ["Minorca"], boxes: [[39.75, 3.75, 40.15, 4.4]] },
  { name: "Formentera", country: "ES", boxes: [[38.6, 1.35, 38.82, 1.62]] },
  { name: "Balearic Islands", country: "ES", aliases: ["Balearics", "Islas Baleares", "Balearen"], boxes: [[38.6, 1.1, 40.15, 4.4]] },
  { name: "Canary Islands", country: "ES", aliases: ["Canaries", "Islas Canarias", "Kanaren"], boxes: [[27.6, -18.3, 29.5, -13.3]] },
  { name: "Tenerife", country: "ES", aliases: ["Teneriffa"], boxes: [[27.95, -16.95, 28.62, -16.1]] },
  { name: "Gran Canaria", country: "ES", boxes: [[27.7, -15.85, 28.2, -15.35]] },
  { name: "Lanzarote", country: "ES", boxes: [[28.8, -13.95, 29.45, -13.4]] },
  { name: "Fuerteventura", country: "ES", boxes: [[28, -14.55, 28.78, -13.8]] },
  { name: "La Palma", country: "ES", boxes: [[28.43, -18.05, 28.88, -17.7]] },
  { name: "Costa Brava", country: "ES", boxes: [[41.65, 2.77, 41.85, 3.4], [41.85, 3, 42.45, 3.4]] },
  { name: "Costa Blanca", country: "ES", boxes: [[37.84, -.85, 38.3, -.4], [38.3, -.55, 38.6, .3], [38.6, -.2, 38.9, .3]] },
  { name: "Costa del Sol", country: "ES", boxes: [[36.3, -5.3, 36.62, -4.4], [36.5, -4.7, 36.82, -3.75]] },
  { name: "Andalusia", country: "ES", aliases: ["Andalucía", "Andalusien"], boxes: [
    [35.9, -7.55, 37.95, -2.2], [36.6, -2.2, 37.45, -1.72], [37.45, -2.2, 37.8, -2], [37.95, -5.5, 38.35, -2.6], [38.35, -5.5, 38.55, -4.6]] },

  { name: "Sicily", country: "IT", aliases: ["Sicilia", "Sizilien"], boxes: [[35.4, 11.9, 38.9, 15.6]] },
  { name: "Sardinia", country: "IT", aliases: ["Sardegna", "Sardinien"], boxes: [[38.8, 8, 41.35, 9.9]] },
  { name: "Apulia", country: "IT", aliases: ["Puglia", "Apulien"], boxes: [
    [39.75, 16.82, 41.3, 18.6], [40.55, 16.72, 40.75, 16.85], [40.76, 16.35, 41.4, 16.85], [41.06, 15.95, 41.45, 16.4], [41.12, 15.3, 42, 16.25]] },
  { name: "Amalfi Coast", country: "IT", aliases: ["Costiera Amalfitana", "Amalfiküste"], boxes: [[40.58, 14.45, 40.68, 14.76]] },
  { name: "Lake Garda", country: "IT", aliases: ["Lago di Garda", "Gardasee"], boxes: [[45.42, 10.5, 45.91, 10.9]] },
  { name: "Lake Como", country: "IT", aliases: ["Lago di Como", "Comer See"], boxes: [[45.8, 9, 46.22, 9.45]] },

  { name: "Provence", country: "FR", boxes: [
    [42.95, 4.4, 43.6, 6.9], [43.6, 4.62, 43.8, 6.75], [43.8, 4.65, 43.88, 6.7], [43.88, 4.79, 44.28, 6.7], [44.28, 6.3, 44.45, 6.95]] },
  { name: "French Riviera", country: "FR", aliases: ["Côte d'Azur"], boxes: [[43.15, 6.55, 43.9, 7.6]] },
  { name: "Corsica", country: "FR", aliases: ["Corse", "Korsika"], boxes: [[41.3, 8.5, 43.05, 9.6]] },
  { name: "Brittany", country: "FR", aliases: ["Bretagne"], boxes: [
    [47.25, -5.2, 48.95, -2.55], [47.5, -2.55, 48.95, -2.07], [47.75, -2.07, 48.75, -1.55], [47.9, -1.55, 48.5, -1.07]] },

  { name: "Crete", country: "GR", aliases: ["Region of Crete", "Kriti", "Kreta"], boxes: [[34.7, 23.4, 35.75, 26.4]] },
  { name: "Cyclades", country: "GR", aliases: ["Kykladen"], boxes: [[36.3, 24.23, 37.99, 25.97]] },
  { name: "Corfu", country: "GR", aliases: ["Kerkyra", "Korfu"], boxes: [[39.3, 19.3, 39.85, 20.15]] },
  { name: "Rhodes", country: "GR", aliases: ["Rodos", "Rhodos"], boxes: [[35.85, 27.65, 36.5, 28.3]] },

  { name: "Istria", country: "HR", aliases: ["Istria County", "Istra", "Istrien"], boxes: [[44.75, 13.4, 45.5, 14.25]] },
  { name: "Dalmatia", country: "HR", aliases: ["Dalmacija", "Dalmatien"], boxes: [[42.35, 14.6, 44.38, 18.6], [44.38, 14.75, 44.52, 15.1]] },

  { name: "Rügen", country: "DE", aliases: ["Rugen", "Ruegen"], boxes: [[54.24, 13.16, 54.7, 13.8], [54.36, 13.07, 54.7, 13.16]] },
  { name: "Usedom", country: "DE", boxes: [[53.83, 13.87, 54.2, 14.3], [54.09, 13.76, 54.2, 13.87]] },
  { name: "Sylt", country: "DE", boxes: [[54.73, 8.2, 55.1, 8.5]] },
  { name: "Uckermark", country: "DE", boxes: [
    [52.94, 13.86, 53, 14.17], [53, 13.42, 53.05, 13.67], [53, 13.84, 53.05, 14.29], [53.05, 13.36, 53.1, 14.36], [53.1, 13.3, 53.25, 14.42],
    [53.25, 13.42, 53.3, 14.12], [53.25, 14.27, 53.3, 14.44], [53.3, 13.51, 53.35, 14.17], [53.35, 13.55, 53.4, 14.22], [53.4, 13.64, 53.45, 14.13],
    [53.45, 13.71, 53.5, 13.8]] },

  { name: "Cornwall", country: "GB", boxes: [[49.85, -6.5, 50.72, -4.2], [50.72, -5, 50.95, -4.4]] },

  { name: "Lombok", country: "ID", boxes: [[-8.98, 115.8, -8.1, 116.75]] },
  { name: "Goa", country: "IN", boxes: [[14.89, 73.68, 15.8, 74.3]] },
  { name: "Phuket", country: "TH", boxes: [[7.7, 98.2, 8.21, 98.48]] },
  { name: "Koh Samui", country: "TH", aliases: ["Ko Samui"], boxes: [[9.38, 99.9, 9.62, 100.12]] },
  { name: "Koh Phangan", country: "TH", aliases: ["Ko Pha-ngan", "Ko Phangan", "Koh Pha Ngan"], boxes: [[9.65, 99.9, 9.85, 100.1]] },
  { name: "Hawaii", country: "US", boxes: [[18.8, -160.6, 22.4, -154.7]] },
];

const same = (a: string, b: string) => words(a) === words(b);
const namesOf = (region: Pick<Region, "name" | "aliases">) => [region.name, ...region.aliases ?? []];

/** One of our regions, as picked in Explore. */
export function popularRegion(name: string, country: string) {
  const region = regions.find(region => region.country === country && same(region.name, name));
  if (!region) return undefined;
  const side = (index: number, pick: (...values: number[]) => number) => pick(...region.boxes.map(box => box[index]));
  const bbox = { south: side(0, Math.min), west: side(1, Math.min), north: side(2, Math.max), east: side(3, Math.max) };
  return {
    name: region.name, country, label: `${region.name}, ${countryName(country)}`, bbox,
    lat: (bbox.south + bbox.north) / 2, lng: (bbox.west + bbox.east) / 2,
    contains: (place: Pick<PlaceSuggestion, "country" | "lat" | "lng">) => place.country === country
      && region.boxes.some(([south, west, north, east]) =>
        place.lat >= south && place.lat <= north && place.lng >= west && place.lng <= east),
  };
}

// NoticeGlobe draws its own outlines for these.
const searchable = [
  ...regions.map(({ name, country, aliases }) => ({ name, country, aliases })),
  ...configuredDestinations.filter(({ name }) => name !== "Berlin").map(({ name, country }) => ({
    name, country, aliases: { Tuscany: ["Toscana", "Toskana"], Ibiza: ["Eivissa"] }[name as string],
  })),
];

const suggestion = ({ name, country }: { name: string; country: string }): PlaceSuggestion => {
  const { lat, lng, bbox } = popularRegion(name, country)
    ?? configuredDestinations.find(place => place.name === name && place.country === country)!;
  return { name, country, label: `${name}, ${countryName(country)}`, lat, lng, bbox, region: true };
};

/** Every region with its other spellings. popular-regions.json is a copy of this for the browser, which can't load the outlines. */
export const regionSuggestions = () => searchable.map(region =>
  ({ ...suggestion(region), ...(region.aliases && { aliases: [...region.aliases] }) }));

/** Puts our regions among the suggestions: first for the full name, second for the start of one. */
export function withRegions(query: string, places: PlaceSuggestion[]): PlaceSuggestion[] {
  const typed = words(query);
  const spellings = (region: typeof searchable[number]) =>
    namesOf(region).flatMap(name => [words(name), words(`${name} ${countryName(region.country)}`)]);
  const full = searchable.filter(region => spellings(region).includes(typed));
  const started = typed.length < 3 ? [] : searchable.filter(region =>
    !full.includes(region) && spellings(region).some(name => name.startsWith(typed)));

  const found = [...full, ...started];
  // Geoapify's "Region of Crete" or the town of Rhodes: ours already covers it.
  const others = places.filter(place => !found.some(region =>
    region.country === place.country && namesOf(region).some(name => same(name, place.name))));
  return [...full.map(suggestion), ...others.slice(0, 1), ...started.map(suggestion), ...others.slice(1)];
}
