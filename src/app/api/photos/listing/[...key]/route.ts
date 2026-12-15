import { hasPreviewPhotoGrant } from "@/lib/noticeglobe-preview-photo";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { listingPhotos, listings, users } from "@/db/schema";
import { onboardingReady } from "@/lib/onboarding-progress";
import { liveOfferFilter } from "@/lib/post-discovery";
import { isListingPhotoKey, readListingPhoto } from "@/lib/photos";
import { authErrorResponse, requireUser } from "@/lib/session";

const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  try {
    const viewer = await requireUser();
    if (viewer.isBanned) return new Response(null, { status: 403, headers: privateHeaders });
    const key = (await params).key.join("/");
    if (!isListingPhotoKey(key)) return new Response(null, { status: 404, headers: privateHeaders });
    if (!onboardingReady(viewer) && !key.startsWith(`uploads/${viewer.id}/`)) {
      if (!hasPreviewPhotoGrant(new URL(request.url).searchParams.get("preview"), viewer.id, key)) {
        return new Response(null, { status: 404, headers: privateHeaders });
      }
      const [cover] = await getDb().select({ id: listingPhotos.id }).from(listingPhotos)
        .innerJoin(listings, eq(listings.id, listingPhotos.listingId))
        .innerJoin(users, eq(users.id, listings.hostId))
        .where(and(eq(listingPhotos.r2Key, key), eq(listingPhotos.sortOrder, 0), liveOfferFilter())).limit(1);
      if (!cover) return new Response(null, { status: 404, headers: privateHeaders });
    }
    const photo = await readListingPhoto(key);
    if (!photo.ok) return new Response(null, { status: photo.status === 404 ? 404 : 502, headers: privateHeaders });
    const type = photo.headers.get("content-type");
    if (!type || !["image/jpeg", "image/png", "image/webp"].includes(type)) {
      return new Response(null, { status: 415, headers: privateHeaders });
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
