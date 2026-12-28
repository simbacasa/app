import { boxAround, lookupPlaceSuggestions } from "@/lib/geo";
import { publicFeaturedDestinations } from "@/lib/noticeglobe-featured";
import { withRegions } from "@/lib/regions";

const noCache = { "Cache-Control": "no-store" };
const countryNames = new Intl.DisplayNames(["en"], { type: "region" });

function featuredCityFallback(query: string) {
  // Bali is a region, so withRegions offers it.
  const city = publicFeaturedDestinations.find(([name]) =>
    name !== "Bali" && name.toLowerCase() === query.toLowerCase());
  if (!city) return null;
  const [name, country, lat, lng] = city;
  return { name, country, lat, lng, label: `${name}, ${countryNames.of(country)}`, bbox: boxAround(lat, lng) };
}

/** Cache usable city suggestions at the edge, and in the browser, so common searches are only looked up once. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = (params.get("q") ?? "").trim().slice(0, 80);
  const scope = params.get("scope") === "destinations" ? "destinations" : "city";
  const lookup = await lookupPlaceSuggestions(query, 6, scope === "destinations", request.signal);
  if (request.signal.aborted) return new Response(null, { status: 499, headers: noCache });

  if (!lookup.ok) {
    console.warn("City search failed", { scope, ...lookup });
    if (scope === "destinations") {
      const city = featuredCityFallback(query);
      const places = withRegions(query, city ? [city] : []);
      if (places.length) return Response.json({ places }, { headers: noCache });
    }
    return Response.json({ places: [], error: "City suggestions are temporarily unavailable." }, {
      status: 503,
      headers: noCache,
    });
  }

  const places = scope === "destinations" ? withRegions(query, lookup.places) : lookup.places;
  return Response.json({ places }, {
    headers: places.length
      ? { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" }
      : noCache,
  });
}
