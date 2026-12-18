import { noticeGlobeCityKey } from "@/lib/noticeglobe-featured";
import illustrations from "./illustrations.json";

// Portrait IDs are shared with the approved character names and captions in illustrations.json.
const routes = [
  [1, "Berlin", "Amsterdam"],                 // Fritz
  [2, "Hamburg", "Copenhagen"],              // Fiete
  [3, "Munich", "Kyoto"],                     // Bruno
  [4, "Paris", "Rome"],                       // Marcel
  [5, "London", "New York"],                  // Pip
  [6, "Amsterdam", "Lisbon"],                 // Ziggy
  [7, "Copenhagen", "Hamburg"],               // Niels
  [8, "Lisbon", "Rio de Janeiro"],            // João
  [9, "Barcelona", "Los Angeles"],            // Lola
  [10, "Rome", "Istanbul"],                   // Gino
  [11, "Istanbul", "Barcelona"],              // Momo
  [12, "Tokyo", "Mexico City"],               // Aki
  [13, "Los Angeles", "Berlin"],              // Buddy
  [14, "Bangkok", "Cape Town"],               // Nok
  [15, "Bali", "Seoul"],                      // Sunny
  [16, "New York", "Tokyo"],                  // Otto
  [17, "Mexico City", "Paris"],               // Luna
  [18, "Rio de Janeiro", "Buenos Aires"],      // Tico
  [19, "Buenos Aires", "Bali"],               // Rudi
  [20, "Cape Town", "Marrakech"],             // Kai
  [21, "Kyoto", "Reykjavík"],                  // Yuki
  [22, "Naples", "Munich"],                   // Nina
  [23, "Reykjavík", "London"],                 // Pingu
  [24, "Marrakech", "Naples"],                // Sami
  [25, "Seoul", "Bangkok"],                   // Bori
] as const;

// Temporary host and seeker portrait IDs, until these cities have their own characters.
const temporary = [
  ["Singapore", 12, 11],
  ["Sydney", 25, 14],
  ["Vancouver", 13, 23],
  ["Honolulu", 16, 9],
  ["Lima", 17, 10],
  ["Santiago", 19, 15],
  ["Dakar", 24, 8],
  ["Nairobi", 20, 3],
  ["Mumbai", 14, 21],
  ["Auckland", 5, 18],
] as const;

const cityKeys = new Map(illustrations.map(({ city, country }) => [city, noticeGlobeCityKey(city, country)]));
const cityKey = (city: string) => cityKeys.get(city) ?? city;
const hostedBy = new Map<string, number>(routes.map(([id, home]) => [cityKey(home), id]));
const soughtBy = new Map<string, number>(routes.map(([id, , destination]) => [cityKey(destination), id]));

for (const [city, host, seeker] of temporary) {
  hostedBy.set(cityKey(city), host);
  soughtBy.set(cityKey(city), seeker);
}

export function cityCharacters(city: string, country: string) {
  const key = noticeGlobeCityKey(city, country);
  return { host: hostedBy.get(key), seeker: soughtBy.get(key) };
}
