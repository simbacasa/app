import sharp from "sharp";
import { readSharedCover } from "@/lib/sharing-artwork";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const missing = () => new Response(null, { status: 404, headers });

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1 || id > 2_147_483_647) return missing();
  function fallback() {
    if (new URL(request.url).searchParams.get("illustration") !== "1") return missing();
    // The sharing-image route rechecks eligibility and embeds the illustration label.
    return new Response(null, { status: 307, headers: { ...headers, Location: `/api/sharing/share/offer/${id}/landscape` } });
  }
  try {
    const source = await readSharedCover(id);
    if (!source) return fallback();
    // Re-encode without metadata. No signed storage URL or original bytes leave this endpoint.
    const jpeg = await sharp(source, { limitInputPixels: 24_000_000 }).autoOrient()
      .resize({ width: 1200, height: 900, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
    return new Response(new Uint8Array(jpeg), { headers: { ...headers, "Content-Type": "image/jpeg" } });
  } catch {
    return fallback();
  }
}
