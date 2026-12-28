/** What the posting form and the server share about a home's street. The street itself is never saved. */

/** The circle on a home's map. It lies around the home's street. */
export const STREET_AREA_RADIUS_M = 500;

/** The middle of that circle. */
export type StreetArea = { lat: number; lng: number };

export type StreetSuggestion = {
  name: string;
  /** Tells apart streets with the same name: "Kreuzberg, 10999, Berlin". */
  detail: string;
  /** Somewhere on the street and the parts of the city it runs through, to find a number on it. */
  lat: number;
  lng: number;
  places: string[];
  /** The neighbourhoods we offer that it's in, if we know. */
  neighbourhoods: string[];
  /** The circle for a home on this street. */
  area: StreetArea;
};
export type PickedStreet = Pick<StreetSuggestion, "name" | "lat" | "lng" | "places">;

export const sameArea = (a: StreetArea | null | undefined, b: StreetArea | null | undefined) =>
  a && b ? Math.abs(a.lat - b.lat) < 1e-4 && Math.abs(a.lng - b.lng) < 1e-4 : !a && !b;

/** The house number in "Weserstr. 17", once the street is known: "Straße des 17. Juni" has none. */
export function typedNumber(text: string, street: string) {
  const known = new Set(street.match(/\d+/g) ?? []);
  return text.match(/\d+\s?[a-z]?(?![\p{L}\d])/giu)?.find(number => !known.has(number.match(/\d+/)![0]))?.trim() ?? "";
}

export function readStreetArea(value: unknown): StreetArea | null {
  const area = value as Partial<StreetArea> | null | undefined;
  return typeof area?.lat === "number" && typeof area.lng === "number" ? { lat: area.lat, lng: area.lng } : null;
}
