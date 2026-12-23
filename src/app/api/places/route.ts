import { lookupPlaceSuggestions } from "@/lib/geo";

const noCache = { "Cache-Control": "no-store" };

/** Cache usable city suggestions at the edge, so common searches share one Photon request. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = (params.get("q") ?? "").trim().slice(0, 80);
  const scope = params.get("scope") === "destinations" ? "destinations" : "city";
  const lookup = await lookupPlaceSuggestions(query, 6, scope === "destinations");

  if (!lookup.ok) {
    console.warn("Photon autocomplete request failed", { scope, ...lookup });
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
