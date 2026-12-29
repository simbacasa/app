import { describe, expect, it } from "vitest";
import { boxAround, type PlaceSuggestion } from "../geo";
import popularRegions from "../popular-regions.json";
import { popularRegion, regionSuggestions, withRegions } from "../regions";

type Town = [name: string, lat: number, lng: number];

// Town positions as OpenStreetMap has them.
const inside: [region: string, country: string, towns: Town[]][] = [
  ["Algarve", "PT", [["Lagos", 37.103, -8.673], ["Aljezur", 37.315, -8.804], ["Odeceixe", 37.433, -8.77]]],
  ["Alentejo", "PT", [["Odemira", 37.598, -8.642], ["Almodôvar", 37.512, -8.06], ["Comporta", 38.38, -8.786], ["Évora", 38.571, -7.909], ["Nisa", 39.515, -7.649]]],
  ["Costa Brava", "ES", [["Cadaqués", 42.289, 3.275], ["Blanes", 41.676, 2.793], ["Palafrugell", 41.918, 3.162]]],
  ["Costa del Sol", "ES", [["Málaga", 36.765, -4.442], ["Marbella", 36.507, -4.805], ["Nerja", 36.747, -3.879]]],
  ["Andalusia", "ES", [["Ronda", 36.742, -5.167], ["Tarifa", 36.013, -5.605], ["Mojácar", 37.14, -1.851], ["Pozoblanco", 38.378, -4.849], ["Segura de la Sierra", 38.299, -2.652]]],
  ["Costa Blanca", "ES", [["Benidorm", 38.541, -0.129], ["Torrevieja", 37.978, -0.683]]],
  ["Mallorca", "ES", [["Sóller", 39.766, 2.715]]],
  ["Menorca", "ES", [["Ciutadella de Menorca", 40.0, 3.835]]],
  ["Fuerteventura", "ES", [["Corralejo", 28.74, -13.869]]],
  ["Lanzarote", "ES", [["Playa Blanca", 28.863, -13.853]]],
  ["Canary Islands", "ES", [["San Sebastián de La Gomera", 28.091, -17.111]]],
  ["Sicily", "IT", [["Messina", 38.194, 15.554], ["Lipari", 38.469, 14.956]]],
  ["Apulia", "IT", [["Otranto", 40.146, 18.491], ["Vieste", 41.883, 16.179], ["Gravina in Puglia", 40.82, 16.423], ["Ginosa", 40.58, 16.756]]],
  ["Amalfi Coast", "IT", [["Praiano", 40.611, 14.531], ["Positano", 40.629, 14.485]]],
  ["Lake Garda", "IT", [["Riva del Garda", 45.887, 10.846], ["Desenzano del Garda", 45.469, 10.539]]],
  ["Lake Como", "IT", [["Bellagio", 45.987, 9.261]]],
  ["Provence", "FR", [["Arles", 43.678, 4.631], ["Avignon", 43.949, 4.806], ["Barcelonnette", 44.386, 6.651], ["Saint-Tropez", 43.273, 6.641]]],
  ["French Riviera", "FR", [["Cannes", 43.552, 7.013], ["Menton", 43.775, 7.503]]],
  ["Brittany", "FR", [["Rennes", 48.111, -1.68], ["Vitré", 48.124, -1.214], ["Saint-Malo", 48.65, -2.026], ["Redon", 47.651, -2.084]]],
  ["Corsica", "FR", [["Bonifacio", 41.387, 9.159]]],
  ["Crete", "GR", [["Chania", 35.512, 24.019]]],
  ["Cyclades", "GR", [["Pollonia", 36.763, 24.526], ["Fira", 36.415, 25.432], ["Ioulida", 37.64, 24.342]]],
  ["Corfu", "GR", [["Paleokastritsa", 39.676, 19.712]]],
  ["Rhodes", "GR", [["Lindos", 36.092, 28.085]]],
  ["Rügen", "DE", [["Binz", 54.401, 13.608], ["Vitte", 54.569, 13.106]]],
  ["Usedom", "DE", [["Zinnowitz", 54.077, 13.909], ["Peenemünde", 54.136, 13.773]]],
  ["Sylt", "DE", [["Westerland", 54.906, 8.307]]],
  ["Uckermark", "DE", [["Prenzlau", 53.317, 13.863], ["Templin", 53.119, 13.502], ["Lychen", 53.213, 13.314], ["Angermünde", 53.018, 13.999], ["Schwedt", 53.06, 14.283], ["Gartz", 53.208, 14.394], ["Fürstenwerder", 53.39, 13.58]]],
  ["Istria", "HR", [["Rovinj", 45.083, 13.634], ["Buzet", 45.408, 13.966]]],
  ["Dalmatia", "HR", [["Povljana", 44.346, 15.113], ["Zadar", 44.117, 15.235], ["Dubrovnik", 42.649, 18.094]]],
  ["Cornwall", "GB", [["Penzance", 50.119, -5.535], ["Bude", 50.829, -4.547], ["Launceston", 50.637, -4.36]]],
  ["Lombok", "ID", [["Senggigi", -8.495, 116.045]]],
  ["Goa", "IN", [["Panjim", 15.499, 73.828], ["Palolem", 15.013, 74.022]]],
  ["Hawaii", "US", [["Hilo", 19.707, -155.082], ["Honolulu", 21.305, -157.856]]],
  ["Koh Phangan", "TH", [["Thong Sala", 9.711, 99.986]]],
  ["Madeira", "PT", [["Funchal", 32.65, -16.909]]],
  ["Azores", "PT", [["Ponta Delgada", 37.739, -25.669]]],
  ["Sardinia", "IT", [["Carloforte", 39.145, 8.306], ["Olbia", 40.923, 9.503]]],
  ["Gran Canaria", "ES", [["Maspalomas", 27.753, -15.597], ["Las Palmas de Gran Canaria", 28.129, -15.435]]],
  ["Tenerife", "ES", [["Los Cristianos", 28.053, -16.717], ["Puerto de la Cruz", 28.416, -16.553]]],
  ["La Palma", "ES", [["Los Llanos de Aridane", 28.659, -17.915]]],
  ["Formentera", "ES", [["Sant Francesc Xavier", 38.705, 1.428]]],
  ["Balearic Islands", "ES", [["Maó", 39.889, 4.266]]],
  ["Phuket", "TH", [["Phuket City", 7.885, 98.389]]],
  ["Koh Samui", "TH", [["Mae Nam", 9.57, 99.996]]],
];
// Towns just past a border or across the water, in none of the regions.
const outside: Record<string, Town[]> = {
  PT: [["Setúbal", 38.524, -8.893], ["Coruche", 38.958, -8.528]],
  ES: [["Figueres", 42.267, 2.964], ["Girona", 41.979, 2.82], ["Águilas", 37.41, -1.58], ["Lorca", 37.695, -1.772], ["Azuaga", 38.259, -5.677], ["Murcia", 37.935, -1.113]],
  IT: [["Villa San Giovanni", 38.218, 15.638], ["Melfi", 40.996, 15.656], ["Sorrento", 40.625, 14.375]],
  FR: [["Nîmes", 43.837, 4.36], ["Gap", 44.561, 6.082], ["Pontorson", 48.555, -1.51], ["La Baule-Escoublac", 47.284, -2.395], ["Châteaubriant", 47.719, -1.376]],
  GR: [["Lavrio", 37.714, 24.055], ["Agios Kirykos", 37.612, 26.294], ["Igoumenitsa", 39.505, 20.264]],
  DE: [["Stralsund", 54.31, 13.082], ["Wolgast", 54.054, 13.776], ["Lassan", 53.949, 13.849], ["Wyk auf Föhr", 54.69, 8.568],
    ["Eberswalde", 52.83, 13.82], ["Joachimsthal", 52.98, 13.745], ["Fürstenberg/Havel", 53.185, 13.14], ["Feldberg", 53.34, 13.44], ["Penkun", 53.297, 14.238], ["Strasburg", 53.51, 13.745]],
  HR: [["Novalja", 44.556, 14.884], ["Rijeka", 45.327, 14.442], ["Cres", 44.96, 14.408], ["Gospić", 44.546, 15.375]],
  GB: [["Plymouth", 50.371, -4.142], ["Holsworthy", 50.812, -4.353]],
  ID: [["Toyapakeh", -8.678, 115.491]],
  IN: [["Karwar", 14.812, 74.132], ["Sawantwadi", 15.908, 73.821]],
};
const regions = inside.map(([name, country]) => popularRegion(name, country)!);

describe("popular regions", () => {
  it.each(inside)("%s (%s) holds its towns", (name, country, towns) => {
    const region = popularRegion(name, country)!;
    expect(towns.filter(([, lat, lng]) => !region.contains({ country, lat, lng }))).toEqual([]);
  });

  it.each(Object.entries(outside))("leaves out neighbouring towns in %s", (country, towns) => {
    expect(towns.flatMap(([town, lat, lng]) => regions.filter(region => region.contains({ country, lat, lng }))
      .map(region => `${town} in ${region.name}`))).toEqual([]);
  });

  it("only counts places in the region's own country", () => {
    // Ayamonte in Spain is across the river from the Algarve.
    expect(popularRegion("Algarve", "PT")!.contains({ country: "ES", lat: 37.21, lng: -7.4 })).toBe(false);
    expect(popularRegion("Crete", "US")).toBeUndefined();
  });
});

describe("region suggestions", () => {
  const place = (name: string, country: string, label = name): PlaceSuggestion =>
    ({ name, label, country, lat: 1, lng: 1, bbox: boxAround(1, 1) });
  const names = (query: string, places: PlaceSuggestion[] = []) => withRegions(query, places).map(({ label }) => label);

  it.each([["Algarve", "Algarve, Portugal"], ["crete greece", "Crete, Greece"], ["Kreta", "Crete, Greece"], ["Puglia", "Apulia, Italy"],
    ["majorca", "Mallorca, Spain"], ["cote d azur", "French Riviera, France"], ["Rugen", "Rügen, Germany"], ["Toscana", "Tuscany, Italy"]])(
    "finds %s", (query, label) => expect(names(query)).toEqual([label]));

  it("puts a half-typed region after the best city", () => {
    expect(names("mad", [place("Madrid", "ES"), place("Madison", "US")])).toEqual(["Madrid", "Madeira, Portugal", "Madison"]);
    expect(names("ma", [place("Madrid", "ES")])).toEqual(["Madrid"]);
  });

  it("replaces the town or official region of the same name, but not one in another country", () => {
    expect(names("rhodes", [place("Rhodes", "GR", "Rhodes town"), place("Rhodes", "US", "Rhodes, Iowa")]))
      .toEqual(["Rhodes, Greece", "Rhodes, Iowa"]);
  });
});

it("gives the browser the same regions as the server", () => {
  expect(popularRegions).toEqual(regionSuggestions());
});
