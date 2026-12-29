import { exploreHref } from "./explore-href";

/** The place a member last chose in Explore's location field, so Explore opens there again. */
export const explorePlaceCookie = "simbacasa-explore-place";

const placeKeys = ["boardCity", "boardCountry", "boardLat", "boardLng", "boardDestination", "boardDestinationArea", "radiusKm"];

function placeOnly(params: URLSearchParams): URLSearchParams {
  return new URLSearchParams(placeKeys.flatMap(key => {
    const value = params.get(key)?.slice(0, 80);
    return value ? [[key, value]] : [];
  }));
}

/** Without a place, the earlier choice is forgotten. */
export function rememberExplorePlace(params?: URLSearchParams) {
  const place = params?.get("boardCity") ? placeOnly(params).toString() : "";
  document.cookie = `${explorePlaceCookie}=${encodeURIComponent(place)}; Path=/; Max-Age=${place ? 31536000 : 0}; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
}

/**
 * Where to open Explore instead, if anywhere. Only for a visit that asks for
 * nothing in particular: links, the globe and saved searches always win.
 */
export function rememberedExploreHref(tab: "homes" | "people", raw: Record<string, string | string[] | undefined>, saved?: string): string | null {
  if (!saved || Object.keys(raw).some(key => key !== "tab" && key !== "lang")) return null;
  const place = placeOnly(new URLSearchParams(saved));
  if (!place.get("boardCity")) return null;
  if (raw.lang === "de") place.set("lang", "de");
  return exploreHref(tab, place);
}
