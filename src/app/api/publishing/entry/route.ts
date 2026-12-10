import { publishingEntry } from "@/lib/publishing-entry";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const kind = query.get("kind");
  if (kind !== "offer" && kind !== "search") return new Response(null, { status: 400 });
  return Response.json(await publishingEntry(kind, query), { headers: { "Cache-Control": "private, no-store" } });
}
