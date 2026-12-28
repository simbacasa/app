import { z } from "zod";
import { authErrorResponse, requireUser } from "@/lib/session";
import { lookupStreetNumber, lookupStreets } from "@/lib/street-area";

const noStore = { "Cache-Control": "private, no-store" };
const lat = z.number().min(-90).max(90);
const lng = z.number().min(-180).max(180);
const city = z.object({ city: z.string().trim().min(1).max(100), country: z.string().regex(/^[A-Z]{2}$/), lat, lng });
const input = z.union([
  z.object({ in: city, street: z.object({ name: z.string().min(1).max(200), lat, lng, places: z.array(z.string().max(200)).max(20) }), number: z.string().trim().regex(/\d/).max(10) }),
  z.object({ in: city.extend({ neighbourhood: z.string().max(100).optional() }), query: z.string().trim().min(2).max(100) }),
]);

/**
 * Streets for the posting form. A POST, so that what a host types is never part of an address
 * that ends up in a log. Nothing here is saved, logged or cached.
 */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const parsed = input.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "Enter a street." }, { status: 400, headers: noStore });
    const lookup = "number" in parsed.data
      ? await lookupStreetNumber(parsed.data.street, parsed.data.number, parsed.data.in, user.id, request.signal)
      : await lookupStreets(parsed.data.query, parsed.data.in, user.id, request.signal);
    if (request.signal.aborted) return new Response(null, { status: 499, headers: noStore });
    if (!lookup.ok) {
      console.warn("Street search failed", lookup);
      return Response.json({ error: "Street suggestions are temporarily unavailable." }, { status: 503, headers: noStore });
    }
    const { ok: _, ...found } = lookup;
    return Response.json(found, { headers: noStore });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "Street suggestions are temporarily unavailable." }, { status: 500, headers: noStore });
  }
}
