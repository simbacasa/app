/** Geoapify answers recorded on 24 December 2026, cut down to the parts we use. */
const place = (name: string, country_code: string, state: string | undefined, lat: number, lon: number, importance: number | undefined,
  other_names: Record<string, string> = {}, more: Record<string, unknown> = {}) => ({
  name, country_code, state, lat, lon, other_names, result_type: "city", category: "administrative", rank: { importance }, ...more,
});

export const BERLIN_ID = "513147ea984eca2a4059cb694fc939424a40f00101f901d6f3000000000000c002089203064265726c696e";
export const COLOGNE_ID = "518d0a9c6c03d71b4059c26b97361c784940f00101f90172f4000000000000c00208920307436f6c6f676e65";
export const PARIS_ID = "a".repeat(40);
export const PORTO_ID = "51303f81c17f3821c05959dc7f643a934440f00101f901a575330000000000c00208920305506f72746f";

export const berlin = place("Berlin", "de", "Berlin", 52.5173885, 13.3951309, .852, { "name:es": "Berlín" }, {
  place_id: BERLIN_ID, bbox: { lat1: 52.3382448, lon1: 13.088345, lat2: 52.6755087, lon2: 13.7611609 },
});
export const ber = place("Ber", "ml", undefined, 16.5, -2.5, .41);
export const chambery = place("Chambéry", "fr", "Auvergne-Rhône-Alpes", 45.5662672, 5.9203636, .625);
export const cologne = place("Cologne", "de", "North Rhine-Westphalia", 50.938361, 6.959974, .758,
  { name: "Köln", "name:de": "Köln", "name:es": "Colonia" }, { place_id: COLOGNE_ID });
export const sanJoseCalifornia = place("San Jose", "us", "California", 37.3361663, -121.890591, .681, { "name:es": "San José" });
export const sanJoseCostaRica = place("San José", "cr", "San Jose Province", 9.9325427, -84.0795782, .64);
export const leon = place("León", "es", "Castile and León", 42.5934528, -5.5616416, .622);
export const lyon = place("Lyon", "fr", "Auvergne-Rhône-Alpes", 45.7578137, 4.8320114, .749, { "name:an": "León" });
export const chiangMai = place("Chiang Mai City Municipality", "th", undefined, 18.7882778, 98.9858802, .58, { "_place_name:en": "Chiang Mai" });
/** The type-ahead search knows Porto as a point, the full-name search as an area. */
export const portoPoint = place("Porto", "pt", undefined, 41.1502195, -8.6103497, .187, {},
  { place_id: "51303f81c17f3821c05959dc7f643a934440f00103f9010653ffb100000000c00208920305506f72746f" });
export const portoArea = place("Porto", "pt", undefined, 41.1502195, -8.6103497, .685, { "name:es": "Oporto" }, { place_id: PORTO_ID });
export const goa = place("Goa", "in", "Goa", 15.3004543, 74.0855134, undefined, { name: "Goa" }, { result_type: "state" });
export const gothenburg = place("Gothenburg", "se", undefined, 57.7072326, 11.9670171, .736,
  { name: "Göteborg", "name:fy": "Goateboarch" }, { category: "populated_place" });
export const parisFrance = place("Paris", "fr", "Ile-de-France", 48.8534951, 2.3483915, .9, {}, { place_id: PARIS_ID });
export const otherParis = place("Paris", "fr", "Nouvelle-Aquitaine", 45.1, .2, 0, {}, { place_id: "b".repeat(40) });

/** What Geoapify's place details say about one place. */
export const details = (name: string, en: string | undefined, country_code: string, lat: number, lon: number, osm_id: number, categories = ["administrative"]) => ({
  type: "FeatureCollection", features: [{ properties: {
    feature_type: "details", name, name_international: en ? { en } : undefined, country_code, lat, lon, categories,
    datasource: { raw: { osm_type: "r", osm_id } },
  } }],
});
export const berlinDetails = details("Berlin", "Berlin", "de", 52.5173885, 13.3951309, 62422);

/** Stands in for Geoapify: `typeAhead` and `fullName` answer the two searches, `byId` the details. */
export const geoapify = ({ typeAhead = [], fullName = [], byId }: { typeAhead?: unknown[]; fullName?: unknown[]; byId?: unknown }) =>
  async (url: URL) => Response.json(url.pathname === "/v2/place-details" ? byId
    : { results: url.pathname.endsWith("/autocomplete") ? typeAhead : fullName });
