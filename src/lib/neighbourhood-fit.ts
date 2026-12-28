import { noticeboardNeighbourhood } from "./noticeboard-search";

export type NeighbourhoodFit = "preferred" | "outside" | "unknown";

export function neighbourhoodFit(preferred: readonly string[] | undefined, neighbourhood: string | null | undefined, city: string): NeighbourhoodFit {
  if (!preferred?.length) return "preferred";
  const district = noticeboardNeighbourhood(neighbourhood ?? "");
  if (!district || district === noticeboardNeighbourhood(city)) return "unknown";
  return preferred.some(area => noticeboardNeighbourhood(area) === district) ? "preferred" : "outside";
}

export function neighbourhoodFitReason(fit: NeighbourhoodFit | undefined, locale: "en" | "de" = "en", reader: "seeker" | "host" = "seeker") {
  const de = locale === "de";
  const host = reader === "host";
  if (fit === "unknown") return host
    ? de ? "In deinem Beitrag steht kein Viertel." : "Your post doesn’t say which neighbourhood your home is in."
    : de ? "Frag, in welchem Viertel es liegt." : "Ask the host which neighbourhood it’s in.";
  if (fit === "outside") return host
    ? de ? "Dein Zuhause liegt außerhalb der gesuchten Viertel." : "Your home is outside the neighbourhoods they prefer."
    : de ? "Liegt außerhalb deiner bevorzugten Viertel." : "Outside your preferred neighbourhoods.";
  return null;
}
