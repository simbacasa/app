import sharp from "sharp";
import { and, eq, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { listingPhotos, listings } from "@/db/schema";
import { onboardingReady } from "@/lib/onboarding-progress";
import { isListingPhotoKey, MAX_PHOTO_BYTES, readListingPhoto } from "@/lib/photos";
import { authErrorResponse, requireUser } from "@/lib/session";

const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  try {
    const viewer = await requireUser();
    if (viewer.isBanned) return new Response(null, { status: 403, headers: privateHeaders });
    const key = (await params).key.join("/");
    if (!isListingPhotoKey(key)) return new Response(null, { status: 404, headers: privateHeaders });
    if (!key.startsWith(`uploads/${viewer.id}/`)) {
      if (!onboardingReady(viewer)) return new Response(null, { status: 404, headers: privateHeaders });
      const [visible] = await getDb().select({ id: listingPhotos.listingId }).from(listingPhotos)
        .innerJoin(listings, eq(listings.id, listingPhotos.listingId))
        .where(and(eq(listingPhotos.r2Key, key), ne(listings.status, "hidden"), ne(listings.status, "draft"))).limit(1);
      if (!visible) return new Response(null, { status: 404, headers: privateHeaders });
    }
    const photo = await readListingPhoto(key);
    if (!photo.ok) return new Response(null, { status: photo.status === 404 ? 404 : 502, headers: privateHeaders });
    const type = photo.headers.get("content-type");
    if (!type || !["image/jpeg", "image/png", "image/webp"].includes(type)) {
      return new Response(null, { status: 415, headers: privateHeaders });
    }
    const width = Number(new URL(request.url).searchParams.get("width"));
    const length = Number(photo.headers.get("content-length"));
    if ((width === 400 || width === 800) && length > 0 && length <= MAX_PHOTO_BYTES) {
      const source = await photo.arrayBuffer();
      try {
        const resized = await sharp(source, { limitInputPixels: 24_000_000 }).autoOrient()
          .resize({ width, height: width, fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
        return new Response(new Uint8Array(resized), { headers: { ...privateHeaders, "Content-Type": "image/webp" } });
      } catch {
        // Older photos remain readable even when the variant cannot be generated.
        return new Response(source, { headers: { ...privateHeaders, "Content-Type": type } });
      }
    }
    return new Response(photo.body, { headers: { ...privateHeaders, "Content-Type": type } });
  } catch (error) {
    const auth = authErrorResponse(error);
    if (auth) {
      auth.headers.set("Cache-Control", privateHeaders["Cache-Control"]);
      return auth;
    }
    return new Response(null, { status: 502, headers: privateHeaders });
  }
}
