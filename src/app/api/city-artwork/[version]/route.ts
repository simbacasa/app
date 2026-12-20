import { getSql } from "@/db";
import { currentHqAdmin } from "@/lib/hq-session";

export async function GET(_request: Request, { params }: { params: Promise<{ version: string }> }) {
  const { version } = await params;
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(version)) return new Response(null, { status: 404 });
  const [row] = await getSql()`
    select v.artwork, (j.active_version = v.id) as active from city_artwork_versions v
    join city_artwork_jobs j on j.city_key = v.city_key where v.id = ${version}::uuid
  `;
  if (!row || (!row.active && (await currentHqAdmin())?.role !== "owner")) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(row.artwork), {
    headers: {
      "Content-Type": "image/webp",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": row.active ? "public, max-age=300" : "private, no-store",
    },
  });
}
