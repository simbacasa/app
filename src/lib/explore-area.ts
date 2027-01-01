import { citySurroundings, destinationScopeName } from "./noticeglobe-scope";
import { noticeGlobeCityKey } from "./noticeglobe-featured";
import { noticeboardNeighbourhood } from "./noticeboard-search";
import type { GlobeDestination } from "./noticeglobe-destinations";
import { areasFor } from "./areas";
import { exploreRadii } from "./explore-radius";

export type FilterDestination = Pick<GlobeDestination, "name" | "country" | "lat" | "lng" | "kind" | "locations">;
type Option = { value: string; label: string };

/** Everything that says how much of a place is searched. */
export const areaKeys = ["boardDestination", "boardDestinationArea", "boardArea", "districts", "radiusKm"] as const;
/** Everything in Explore's address that says where. */
export const placeKeys = ["continent", "country", "city", "boardCity", "boardCountry", "boardLat", "boardLng", "place", "lat", "lng", "bbox", ...areaKeys] as const;

/**
 * What Explore asks once a place is chosen, one question at a time: the
 * neighbourhoods of a big city or its surroundings, the places on an island or in a region, and
 * the distance around a smaller place. A wider area that comes with a link
 * stays visible in a big city, so it can be taken off.
 */
export function placeChoices({ city, country, destination, postsAround = false, params, de = false }: {
  city: string; country?: string; destination?: FilterDestination;
  /** Someone posted just outside the city. */
  postsAround?: boolean; params: URLSearchParams; de?: boolean;
}) {
  const grouped = params.get("boardDestination") === "1";
  const surroundings = Boolean(destination && citySurroundings(destination));
  const region = destination && !surroundings && (destination.kind === "region"
    || destination.locations.some(place => place.name !== destination.name)) ? destination : undefined;
  const area = grouped ? params.get("boardDestinationArea") ?? "" : "exact";
  const town = grouped ? destination?.locations.find(place => noticeGlobeCityKey(place.name, place.country) === area) : undefined;
  const centre = town?.name ?? city;
  const lat = town ? String(town.lat) : params.get("boardLat") ?? destination?.lat.toString() ?? params.get("lat");
  const lng = town ? String(town.lng) : params.get("boardLng") ?? destination?.lng.toString() ?? params.get("lng");
  const radius = params.get("radiusKm") ?? "";
  // An own search covers the places close by until its city is chosen here.
  const nearby = Boolean(params.get("bbox") && !params.get("boardCity") && !radius && !params.get("districts"));

  const neighbourhoods = town || region ? [] : areasFor(city, country ?? "");
  const whole = de ? `Ganz ${city}` : `All of ${city}`;
  const places: Option[] = region ? [
    { value: "", label: whole },
    // Posts can be filed under the region's own name, such as the town of Rhodes.
    ...(!grouped || region.locations.some(place => place.name === region.name)
      ? [{ value: "exact", label: de ? `Der Ort ${region.name}` : `The town of ${region.name}` }] : []),
    ...region.locations.filter(place => place.name !== region.name)
      .map(place => ({ value: noticeGlobeCityKey(place.name, place.country), label: place.name })),
  ] : [];

  const reach = radius || (nearby ? "nearby"
    : surroundings && grouped && area === "" ? "around" : surroundings && area === "surroundings" ? "outside" : "");
  // A whole island or region, also one without any posts yet.
  const everywhere = grouped && area === "" && !surroundings && !neighbourhoods.length;
  const around = surroundings && !town && destination && (postsAround || reach === "around")
    ? { value: "around", label: destinationScopeName(destination, undefined, de) } : undefined;
  const distances: Option[] = city && (!everywhere || radius) ? [
    { value: "", label: everywhere ? whole : de ? `Nur ${centre}` : `Only ${centre}` },
    ...(nearby ? [{ value: "nearby", label: de ? `${city} und Umgebung` : `${city} & nearby` }] : []),
    // "Within 25 km" already says it, so the name only shows for someone who came with it from the globe.
    ...(around && reach === "around" && !neighbourhoods.length ? [around] : []),
    ...(reach === "outside" ? [{ value: "outside", label: de ? `Nur die Umgebung von ${city}` : `Only around ${city}` }] : []),
    ...(lat && lng ? exploreRadii.map(km => ({ value: String(km), label: de ? `${km} km Umkreis` : `Within ${km} km` })) : []),
  ].filter(({ value }) => !neighbourhoods.length || !value || value === reach) : [];

  return { neighbourhoods, around: neighbourhoods.length ? around : undefined, places: places.length > 1 ? places : [], place: area, distances: distances.length > 1 ? distances : [],
    reach, centre, surroundings, position: lat && lng ? { lat, lng } : undefined };
}

/** Someone who named no neighbourhoods is happy anywhere in the city. */
export function searchesNeighbourhood(areas: readonly string[], selected: ReadonlySet<string>): boolean {
  return !selected.size || !areas.length || areas.some(area => selected.has(noticeboardNeighbourhood(area)));
}

/** "Kreuzberg", or "3 neighbourhoods" when there isn't room for every name. */
export function neighbourhoodSummary(selected: readonly string[], de = false): string {
  return selected.length === 1 ? selected[0] : `${selected.length} ${de ? "Stadtteile" : "neighbourhoods"}`;
}
