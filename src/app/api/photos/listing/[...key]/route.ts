import { after } from "next/server";
import sharp from "sharp";
import { and, eq, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { listingPhotos, listings } from "@/db/schema";
import { onboardingReady } from "@/lib/onboarding-progress";
import { isListingPhotoKey, LISTING_PHOTO_WIDTHS, MAX_PHOTO_BYTES, readListingPhoto, readResizedPhoto, storeResizedPhoto } from "@/lib/photos";
import { authErrorResponse, requireUser } from "@/lib/session";

const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
// A photo never changes under its address, so the member's own browser may keep it for an hour. Shared caches never do.
const photoHeaders = { ...privateHeaders, "Cache-Control": "private, max-age=3600" };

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
    const requested = Number(new URL(request.url).searchParams.get("width"));
    const width = LISTING_PHOTO_WIDTHS.find(size => size === requested);
    const copy = width && await readResizedPhoto(key, width);
    if (copy) return new Response(copy.body, { headers: { ...photoHeaders, "Content-Type": "image/webp" } });
    const photo = await readListingPhoto(key);
    if (!photo.ok) return new Response(null, { status: photo.status === 404 ? 404 : 502, headers: privateHeaders });
    const type = photo.headers.get("content-type");
    if (!type || !["image/jpeg", "image/png", "image/webp"].includes(type)) {
      return new Response(null, { status: 415, headers: privateHeaders });
    }
    const length = Number(photo.headers.get("content-length"));
    if (width && length > 0 && length <= MAX_PHOTO_BYTES) {
      const source = await photo.arrayBuffer();
      try {
        const resized = new Uint8Array(await sharp(source, { limitInputPixels: 24_000_000 }).autoOrient()
          .resize({ width, height: width, fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer());
        after(() => storeResizedPhoto(key, width, resized).catch(() => console.warn("Could not store a smaller photo.")));
        return new Response(resized, { headers: { ...photoHeaders, "Content-Type": "image/webp" } });
      } catch {
        // Older photos remain readable even when the variant cannot be generated.
        return new Response(source, { headers: { ...photoHeaders, "Content-Type": type } });
      }
    }
    return new Response(photo.body, { headers: { ...photoHeaders, "Content-Type": type } });
  } catch (error) {
    const auth = authErrorResponse(error);
    if (auth) {
      auth.headers.set("Cache-Control", privateHeaders["Cache-Control"]);
      return auth;
    }
    return new Response(null, { status: 502, headers: privateHeaders });
  }
}
