import type { GlobeCity } from "./noticeglobe";
import { boxAround } from "./geo";

export const visibleNoticeGlobePinLimit = 20;
export const featuredDestinations = [
  ["Berlin","DE",52.52,13.405], ["Hamburg","DE",53.55,9.99], ["Munich","DE",48.137,11.575],
  ["Paris","FR",48.86,2.35], ["London","GB",51.50,-.12], ["Amsterdam","NL",52.37,4.89],
  ["Copenhagen","DK",55.68,12.57], ["Lisbon","PT",38.72,-9.14], ["Barcelona","ES",41.38,2.17],
  ["Rome","IT",41.90,12.50], ["Istanbul","TR",41.01,28.98], ["Tokyo","JP",35.68,139.76],
  ["Los Angeles","US",34.05,-118.24], ["Bangkok","TH",13.76,100.50], ["Bali","ID",-8.4095,115.1889],
  ["New York","US",40.71,-74.01], ["Mexico City","MX",19.43,-99.13],
  ["Rio de Janeiro","BR",-22.90,-43.17], ["Buenos Aires","AR",-34.60,-58.38], ["Cape Town","ZA",-33.92,18.42],
] as const;

export const publicFeaturedDestinations = [
  ...featuredDestinations, ["Kyoto","JP",35.02,135.76], ["Naples","IT",40.85,14.27],
  ["Reykjavík","IS",64.15,-21.94], ["Marrakech","MA",31.63,-8], ["Seoul","KR",37.56,126.98],
  ["Singapore","SG",1.35,103.82], ["Sydney","AU",-33.87,151.21],
  ["Vancouver","CA",49.28,-123.12], ["Honolulu","US",21.31,-157.86], ["Lima","PE",-12.05,-77.04],
  ["Santiago","CL",-33.45,-70.67], ["Dakar","SN",14.69,-17.45], ["Nairobi","KE",-1.29,36.82],
  ["Mumbai","IN",19.08,72.88], ["Auckland","NZ",-36.85,174.76],
] as const;

export type FeaturedGlobeCity = GlobeCity & { featured?: boolean };
const aliases: Record<string, string> = {
  "DE:münchen": "munich", "DK:københavn": "copenhagen", "PT:lisboa": "lisbon",
  "IT:roma": "rome", "IT:napoli": "naples", "MX:ciudad de méxico": "mexico city",
  "US:new york city": "new york", "TR:i̇stanbul": "istanbul",
};

export function noticeGlobeCityKey(name: string, country: string) {
  const lower = name.normalize("NFC").trim().toLowerCase();
  return country + ":" + (aliases[country + ":" + lower] ?? lower);
}

/** Keep genuine activity and canonical coordinates when a featured destination already has posts. */
export function includeFeaturedDestinations(cities: readonly GlobeCity[], restricted = false): FeaturedGlobeCity[] {
  const activity = new Map(cities.map(city => [noticeGlobeCityKey(city.name, city.country), city]));
  const featured = (restricted ? publicFeaturedDestinations : featuredDestinations).map(([name, country, lat, lng]): FeaturedGlobeCity => {
    const id = noticeGlobeCityKey(name, country);
    const city = activity.get(id);
    activity.delete(id);
    return city ? { ...city, featured: true } : {
      name, country, label: name, lat, lng, bbox: boxAround(lat, lng),
      homes: 0, searches: 0, latestHomeAt: null, latestSearchAt: null, featured: true,
    };
  });
  return [...featured, ...Array.from(activity.values(), city => ({ ...city, featured: false }))];
}
