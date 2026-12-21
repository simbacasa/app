import { noticeboardNeighbourhood } from "./noticeboard-search";

export type NeighbourhoodFit = "preferred" | "outside" | "unknown";

export function neighbourhoodFit(preferred: readonly string[] | undefined, neighbourhood: string | null | undefined, city: string): NeighbourhoodFit {
  if (!preferred?.length) return "preferred";
  const district = noticeboardNeighbourhood(neighbourhood ?? "");
  if (!district || district === noticeboardNeighbourhood(city)) return "unknown";
  return preferred.some(area => noticeboardNeighbourhood(area) === district) ? "preferred" : "outside";
}

export function neighbourhoodFitReason(fit: NeighbourhoodFit | undefined, locale: "en" | "de" = "en") {
  if (fit === "unknown") return locale === "de" ? "Das Viertel wurde nicht angegeben." : "The neighbourhood hasn’t been specified.";
  if (fit === "outside") return locale === "de" ? "Liegt außerhalb deiner bevorzugten Viertel." : "Outside your preferred neighbourhoods.";
  return null;
}
