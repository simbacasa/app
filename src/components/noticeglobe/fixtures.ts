import type { PlaceSuggestion } from "@/lib/geo";

const centres = [
  ["Berlin","Germany","DE",52.52,13.405], ["Lisbon","Portugal","PT",38.72,-9.14],
  ["Barcelona","Spain","ES",41.39,2.17], ["Copenhagen","Denmark","DK",55.68,12.57],
  ["Istanbul","Türkiye","TR",41.01,28.98], ["New York","United States","US",40.71,-74.01],
  ["Cape Town","South Africa","ZA",-33.92,18.42], ["Tokyo","Japan","JP",35.68,139.69],
  ["Melbourne","Australia","AU",-37.81,144.96], ["Helsinki","Finland","FI",60.17,24.94],
  ["Potsdam","Germany","DE",52.39,13.06], ["Leipzig","Germany","DE",51.34,12.37],
  ["Dresden","Germany","DE",51.05,13.74], ["Hamburg","Germany","DE",53.55,9.99],
  ["Vancouver","Canada","CA",49.28,-123.12], ["Mexico City","Mexico","MX",19.43,-99.13],
  ["Bogotá","Colombia","CO",4.71,-74.07], ["Buenos Aires","Argentina","AR",-34.60,-58.38],
  ["Reykjavík","Iceland","IS",64.15,-21.94], ["Accra","Ghana","GH",5.56,-.21],
  ["Nairobi","Kenya","KE",-1.29,36.82], ["Mumbai","India","IN",19.08,72.88],
  ["Taipei","Taiwan","TW",25.03,121.57], ["Wellington","New Zealand","NZ",-41.29,174.78],
] as const;

export const cities: PlaceSuggestion[] = centres.map(([name, countryName, country, lat, lng]) =>
  ({ name, label: `${name}, ${countryName}`, country, lat, lng, bbox: {west: lng - .15, south: lat - .15, east: lng + .15, north: lat + .15} }));

const homeTitles = ["A quiet room by the park", "A sunny flat for slower mornings", "A home with a window seat", "A little studio near the markets", "A flat with books and afternoon sun"];
const names = ["Mira", "Jonah", "Ari", "Lea", "Sam", "Noor", "Alex"];
const portraits = ["portrait-street.jpg", "portrait-window.jpg", "", "portrait-fridge.jpg", "", "", ""];
const photos = ["altbau-main.jpg", "shared-main.jpg", "studio-main.jpg", "shared-second.jpg"];

export type Activity = { id: string; city: number; kind: "home" | "search"; title: string; image: string; dates: string; price: string; description: string; rank: number };

export const sampleActivity: Activity[] = centres.flatMap((_, city) => {
  const count = [13,5,4,3,4,6,2,5,3,0,2,3,2,3,2,2,2,2,2,2,2,2,2,2][city];
  return Array.from({length: count}, (_, i): Activity => {
    const home = (i + city) % 2 === 0;
    const person = (i * 3 + city) % names.length;
    return {
      id: `${city}-${i}`, city, kind: home ? "home" : "search",
      title: home ? homeTitles[(i + city) % homeTitles.length] : names[person],
      image: home ? `/samples/homes/${photos[(i + city) % photos.length]}` : portraits[person] ? `/samples/${portraits[person]}` : "/avatars/lions/classic.png",
      dates: ["8–22 Jan 2027", "From 1 Feb 2027 · open-ended", "Mar 2027 · three weeks", "Feb–Apr 2027 · flexible move-in"][(i + city) % 4],
      price: home ? `€${[28, 42, 54][i % 3]} / night` : `€${[480, 650, 820][i % 3]} / month`,
      description: home ? "A lived-in home with plenty of light and a good spot for your first coffee." : "Looking for a friendly place to land with enough space to read and cook.",
      rank: i * centres.length + city,
    };
  });
}).sort((a,b) => a.rank - b.rank);

export function reviewDates(index: number) {
  const startDay = Date.UTC(2027, index % 3, 1 + index % 8) / 86_400_000;
  return { startDay, endDay: startDay + 14 + index % 3 * 7 };
}
