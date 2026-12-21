export type CityArtwork =
  | "Rome" | "Los Angeles"
  | "Berlin" | "Barcelona" | "Amsterdam" | "Paris" | "London" | "Lisbon"
  | "Copenhagen" | "Istanbul" | "Kyoto" | "Tokyo" | "Naples" | "Rio"
  | "Vancouver" | "Honolulu" | "Lima" | "Santiago" | "Dakar" | "Nairobi" | "Mumbai" | "Auckland"
  | "Hamburg" | "Munich" | "Bali" | "New York"
  | "Cape Town" | "Marrakech" | "Porto" | "Sydney" | "Bangkok" | "Singapore" | "Mexico City" | "Buenos Aires" | "Seoul" | "Vienna" | "Budapest" | "Stockholm" | "Oslo" | "Helsinki" | "Zurich"
  | "Reykjavík" | "Coastal" | "Village" | "generic";

type CityStyle = { art: CityArtwork; zone?: string };

const destinations: Record<string, CityStyle> = {
  "it:rome": { art: "Rome", zone: "Europe/Rome" },
  "us:los angeles": { art: "Los Angeles", zone: "America/Los_Angeles" },
  "ca:vancouver": { art: "Vancouver", zone: "America/Vancouver" },
  "us:honolulu": { art: "Honolulu", zone: "Pacific/Honolulu" },
  "pe:lima": { art: "Lima", zone: "America/Lima" },
  "cl:santiago": { art: "Santiago", zone: "America/Santiago" },
  "sn:dakar": { art: "Dakar", zone: "Africa/Dakar" },
  "ke:nairobi": { art: "Nairobi", zone: "Africa/Nairobi" },
  "in:mumbai": { art: "Mumbai", zone: "Asia/Kolkata" },
  "nz:auckland": { art: "Auckland", zone: "Pacific/Auckland" },

  "de:hamburg": { art: "Hamburg", zone: "Europe/Berlin" },
  "de:munich": { art: "Munich", zone: "Europe/Berlin" },
  "id:bali": { art: "Bali", zone: "Asia/Makassar" },
  "us:new york": { art: "New York", zone: "America/New_York" },
  "za:cape town": { art: "Cape Town", zone: "Africa/Johannesburg" },
  "ma:marrakech": { art: "Marrakech", zone: "Africa/Casablanca" },
  "pt:porto": { art: "Porto", zone: "Europe/Lisbon" },
  "au:sydney": { art: "Sydney", zone: "Australia/Sydney" },
  "th:bangkok": { art: "Bangkok", zone: "Asia/Bangkok" },
  "sg:singapore": { art: "Singapore", zone: "Asia/Singapore" },
  "mx:mexico city": { art: "Mexico City", zone: "America/Mexico_City" },
  "ar:buenos aires": { art: "Buenos Aires", zone: "America/Argentina/Buenos_Aires" },
  "kr:seoul": { art: "Seoul", zone: "Asia/Seoul" },
  "at:vienna": { art: "Vienna", zone: "Europe/Vienna" },
  "hu:budapest": { art: "Budapest", zone: "Europe/Budapest" },
  "se:stockholm": { art: "Stockholm", zone: "Europe/Stockholm" },
  "no:oslo": { art: "Oslo", zone: "Europe/Oslo" },
  "fi:helsinki": { art: "Helsinki", zone: "Europe/Helsinki" },
  "ch:zurich": { art: "Zurich", zone: "Europe/Zurich" },
  "de:berlin": { art: "Berlin", zone: "Europe/Berlin" },
  "es:barcelona": { art: "Barcelona", zone: "Europe/Madrid" },
  "nl:amsterdam": { art: "Amsterdam", zone: "Europe/Amsterdam" },
  "fr:paris": { art: "Paris", zone: "Europe/Paris" },
  "gb:london": { art: "London", zone: "Europe/London" },
  "pt:lisbon": { art: "Lisbon", zone: "Europe/Lisbon" },
  "dk:copenhagen": { art: "Copenhagen", zone: "Europe/Copenhagen" },
  "tr:istanbul": { art: "Istanbul", zone: "Europe/Istanbul" },
  "jp:tokyo": { art: "Tokyo", zone: "Asia/Tokyo" },
  "it:naples": { art: "Naples", zone: "Europe/Rome" },
  "it:napoli": { art: "Naples", zone: "Europe/Rome" },
  "br:rio de janeiro": { art: "Rio", zone: "America/Sao_Paulo" },
  "jp:kyoto": { art: "Kyoto", zone: "Asia/Tokyo" },
  "is:reykjavík": { art: "Reykjavík", zone: "Atlantic/Reykjavik" },
  "gb:whitby": { art: "Coastal", zone: "Europe/London" },
  "de:rothenburg ob der tauber": { art: "Village", zone: "Europe/Berlin" },
};

const regional: Record<string, CityStyle> = {
  de: { art: "Village", zone: "Europe/Berlin" },
  gb: { art: "London", zone: "Europe/London" },
  fr: { art: "Paris", zone: "Europe/Paris" },
  jp: { art: "Kyoto", zone: "Asia/Tokyo" },
};

const destinationZones: Record<string, string> = { "es:ibiza": "Europe/Madrid", "it:tuscany": "Europe/Rome" };

export function cityArtwork(name: string, country: string, lat: number, lng: number) {
  const code = country.toLowerCase();
  const key = code + ":" + name.trim().normalize("NFC").toLowerCase();
  const aliases: Record<string, string> = { "it:roma": "it:rome", "de:münchen": "de:munich", "us:new york city": "us:new york", "pt:lisboa": "pt:lisbon", "dk:københavn": "dk:copenhagen", "ma:marrakesh": "ma:marrakech", "mx:ciudad de méxico": "mx:mexico city", "ch:zürich": "ch:zurich", "at:wien": "at:vienna", "tr:i̇stanbul": "tr:istanbul", "is:reykjavik": "is:reykjavík" };
  const destination = destinations[aliases[key] ?? key];
  const style = destination ?? regional[code] ?? { art: "generic" as const };
  const id = key + ":" + lat.toFixed(2) + ":" + lng.toFixed(2);
  let seed = 0;
  for (const character of id) seed = (Math.imul(seed, 31) + character.charCodeAt(0)) >>> 0;
  return { ...style, zone: style.zone ?? destinationZones[key], landmark: Boolean(destination), seed };
}

export const reviewDestinations = [
  { name: "Rome", country: "IT", lat: 41.90, lng: 12.50 },
  { name: "Los Angeles", country: "US", lat: 34.05, lng: -118.24 },
  { name: "Vancouver", country: "CA", lat: 49.28, lng: -123.12 },
  { name: "Honolulu", country: "US", lat: 21.31, lng: -157.86 },
  { name: "Lima", country: "PE", lat: -12.05, lng: -77.04 },
  { name: "Santiago", country: "CL", lat: -33.45, lng: -70.67 },
  { name: "Dakar", country: "SN", lat: 14.69, lng: -17.45 },
  { name: "Nairobi", country: "KE", lat: -1.29, lng: 36.82 },
  { name: "Mumbai", country: "IN", lat: 19.08, lng: 72.88 },
  { name: "Auckland", country: "NZ", lat: -36.85, lng: 174.76 },

  { name: "Hamburg", country: "DE", lat: 53.55, lng: 9.99 },
  { name: "Munich", country: "DE", lat: 48.14, lng: 11.58 },
  { name: "Bali", country: "ID", lat: -8.41, lng: 115.19 },
  { name: "New York", country: "US", lat: 40.71, lng: -74.01 },
  { name: "Berlin", country: "DE", lat: 52.52, lng: 13.4 },
  { name: "Barcelona", country: "ES", lat: 41.38, lng: 2.17 },
  { name: "Amsterdam", country: "NL", lat: 52.37, lng: 4.89 },
  { name: "Paris", country: "FR", lat: 48.86, lng: 2.35 },
  { name: "London", country: "GB", lat: 51.5, lng: -0.12 },
  { name: "Lisbon", country: "PT", lat: 38.72, lng: -9.14 },
  { name: "Copenhagen", country: "DK", lat: 55.68, lng: 12.57 },
  { name: "Istanbul", country: "TR", lat: 41.01, lng: 28.98 },
  { name: "Tokyo", country: "JP", lat: 35.68, lng: 139.76 },
  { name: "Kyoto", country: "JP", lat: 35.02, lng: 135.76 },
  { name: "Naples", country: "IT", lat: 40.85, lng: 14.27 },
  { name: "Rio de Janeiro", country: "BR", lat: -22.9, lng: -43.17 },
  { name: "Reykjavík", country: "IS", lat: 64.15, lng: -21.94 },
  { name: "Whitby", country: "GB", lat: 54.49, lng: -0.61 },
  { name: "Rothenburg ob der Tauber", country: "DE", lat: 49.38, lng: 10.18 },
  { name: "Freiburg", country: "DE", lat: 48, lng: 7.85 },
  { name: "Worcester", country: "GB", lat: 52.19, lng: -2.22 },
  { name: "Cape Town", country: "ZA", lat: -33.92, lng: 18.42 },
  { name: "Marrakech", country: "MA", lat: 31.63, lng: -8 },
  { name: "Porto", country: "PT", lat: 41.16, lng: -8.63 },
  { name: "Sydney", country: "AU", lat: -33.87, lng: 151.21 },
  { name: "Bangkok", country: "TH", lat: 13.76, lng: 100.5 },
  { name: "Singapore", country: "SG", lat: 1.35, lng: 103.82 },
  { name: "Mexico City", country: "MX", lat: 19.43, lng: -99.13 },
  { name: "Buenos Aires", country: "AR", lat: -34.6, lng: -58.38 },
  { name: "Seoul", country: "KR", lat: 37.56, lng: 126.98 },
  { name: "Vienna", country: "AT", lat: 48.21, lng: 16.37 },
  { name: "Budapest", country: "HU", lat: 47.5, lng: 19.04 },
  { name: "Stockholm", country: "SE", lat: 59.33, lng: 18.07 },
  { name: "Oslo", country: "NO", lat: 59.91, lng: 10.75 },
  { name: "Helsinki", country: "FI", lat: 60.17, lng: 24.94 },
  { name: "Zurich", country: "CH", lat: 47.38, lng: 8.54 },
];
