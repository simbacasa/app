import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { isListingPhotoKey, MAX_PHOTO_BYTES, readListingPhoto } from "@/lib/photos";
import { sharedCoverKey } from "@/lib/shared-posts";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const missing = () => new Response(null, { status: 404, headers });

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1 || id > 2_147_483_647) return missing();
  const key = await sharedCoverKey(id);
  if (!key) return missing();
  try {
    let source: Buffer;
    if (isListingPhotoKey(key)) {
      const file = await readListingPhoto(key);
      const size = Number(file.headers.get("content-length"));
      if (!file.ok || size <= 0 || size > MAX_PHOTO_BYTES || !file.body) return missing();
      const reader = file.body.getReader();
      const chunks: Buffer[] = [];
      let bytes = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > MAX_PHOTO_BYTES) {
          await reader.cancel();
          return missing();
        }
        chunks.push(Buffer.from(value));
      }
      source = Buffer.concat(chunks);
    } else if (process.env.NODE_ENV === "development" && /^samples\/homes\/(altbau|shared|studio)-(main|second|kitchen|bath)\.jpg$/.test(key)) {
      source = await readFile(join(process.cwd(), "public", key));
    } else return missing();
    // Re-encode without metadata. No signed storage URL or original bytes leave this endpoint.
    const jpeg = await sharp(source, { limitInputPixels: 24_000_000 }).autoOrient()
      .resize({ width: 1200, height: 900, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
    return new Response(new Uint8Array(jpeg), { headers: { ...headers, "Content-Type": "image/jpeg" } });
  } catch {
    return missing();
  }
}
