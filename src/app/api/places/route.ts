import { boxAround, lookupPlaceSuggestions } from "@/lib/geo";
import { publicFeaturedDestinations } from "@/lib/noticeglobe-featured";

const noCache = { "Cache-Control": "no-store" };
const countryNames = new Intl.DisplayNames(["en"], { type: "region" });

function featuredCityFallback(query: string) {
  // Bali is a regional hub. Its centre cannot substitute for a city or locality.
  const city = publicFeaturedDestinations.find(([name]) =>
    name !== "Bali" && name.toLowerCase() === query.toLowerCase());
  if (!city) return null;
  const [name, country, lat, lng] = city;
  return { name, country, lat, lng, label: `${name}, ${countryNames.of(country)}`, bbox: boxAround(lat, lng) };
}

/** Cache usable city suggestions at the edge, so common searches share one Photon request. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = (params.get("q") ?? "").trim().slice(0, 80);
  const scope = params.get("scope") === "destinations" ? "destinations" : "city";
  const lookup = await lookupPlaceSuggestions(query, 6, scope === "destinations", request.signal);
  if (request.signal.aborted) return new Response(null, { status: 499, headers: noCache });

  if (!lookup.ok) {
    console.warn("Photon autocomplete request failed", { scope, ...lookup });
    const city = scope === "destinations" ? featuredCityFallback(query) : null;
    if (city) return Response.json({ places: [city] }, { headers: noCache });
    return Response.json({ places: [], error: "City suggestions are temporarily unavailable." }, {
      status: 503,
      headers: noCache,
    });
  }

  return Response.json({ places: lookup.places }, {
    headers: lookup.places.length
      ? { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" }
      : noCache,
  });
}
