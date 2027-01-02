import { eq } from "drizzle-orm";
import { after } from "next/server";
import { z } from "zod";
import { listings } from "@/db/schema";
import { syncListingPost } from "@/lib/bot";
import { getListing, replaceListingPhotos } from "@/lib/listings";
import { checkNewListingPhotos } from "@/lib/photo-validation";
import { prepareSmallerPhotos } from "@/lib/smaller-photos";
import { listingGraceExists, paidListingVisibility } from "@/lib/listing-visibility-policy";
import { withPostOwnerLock } from "@/lib/post-limits";
import { publicationEntitlement } from "@/lib/publication-entitlement";
import { publishingNow, publishingRightsResponse } from "@/lib/publishing-rights";
import { listingPhotoError, OFFER_PHOTO_REQUIRED } from "@/lib/photos";
import { emptyPropertyDetails, photoFramingsSchema, propertyDetailsSchema, retainedPhotoFramings } from "@/lib/property-details";
import { authErrorResponse, requirePublisher } from "@/lib/session";

const selection = z.object({
  keys: z.array(z.string()),
  framing: propertyDetailsSchema.shape.coverFraming,
  framings: photoFramingsSchema.optional(),
});
const update = z.object({ original: selection, next: selection });

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requirePublisher();
    const id = Number((await params).id);
    const listing = Number.isSafeInteger(id) ? await getListing(id) : null;
    if (!listing || listing.hostId !== member.id || listing.status === "hidden") {
      return Response.json({ error: "Offer not found." }, { status: 404 });
    }
    const parsed = update.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "Check your photos and try again." }, { status: 400 });
    const { original, next } = parsed.data;
    const photoError = listingPhotoError(next.keys, member.id, listing.photoKeys, true);
    if (photoError) return Response.json({ error: photoError }, { status: 400 });
    if (!await checkNewListingPhotos(next.keys, listing.photoKeys)) {
      return Response.json({ error: "Some photos could not be verified. Upload them again before saving." }, { status: 400 });
    }

    const saved = await withPostOwnerLock(member.id, async tx => {
      const now = publishingNow();
      const [current] = await tx.select({
        hostId: listings.hostId, status: listings.status, details: listings.propertyDetails,
        launch: listings.launchEntitled,
        inGrace: listingGraceExists(listings.hostId, now),
        visible: paidListingVisibility("offer", listings.id, listings.hostId, listings.launchEntitled, now),
      }).from(listings).where(eq(listings.id, id)).for("update");
      if (!current || current.hostId !== member.id || current.status === "hidden") return false;
      const offer = await getListing(id, tx);
      if (!offer || offer.photoKeys.length !== original.keys.length ||
          offer.photoKeys.some((key, index) => key !== original.keys[index]) ||
          current.details?.coverFraming?.x !== original.framing?.x ||
          current.details?.coverFraming?.y !== original.framing?.y) return false;

      const currentFramings = retainedPhotoFramings(offer.photoKeys, current.details?.photoFramings, current.details?.coverFraming);
      if (original.framings && offer.photoKeys.some(key =>
        original.framings?.[key]?.x !== currentFramings[key]?.x ||
        original.framings?.[key]?.y !== currentFramings[key]?.y)) return false;

      if (current.status === "published" && next.keys.length === 0) return "photo-required";

      const changedOrder = next.keys.length !== offer.photoKeys.length || next.keys.some((key, index) => key !== offer.photoKeys[index]);
      if (current.status === "published" && (!current.visible || (changedOrder && !current.launch && !current.inGrace))) {
        await publicationEntitlement(tx, member.id, now);
      }

      const framing = next.keys.length ? next.framing ?? null : null;
      const photoFramings = retainedPhotoFramings(next.keys, next.framings ?? currentFramings, framing);
      const propertyDetails = current.details || Object.keys(photoFramings).length
        ? { ...(current.details ?? emptyPropertyDetails), coverFraming: framing, photoFramings }
        : null;
      await tx.update(listings).set({ propertyDetails, updatedAt: Date.now() }).where(eq(listings.id, id));
      if (changedOrder) await replaceListingPhotos(tx, id, next.keys);
      return true;
    });
    if (saved === "photo-required") return Response.json({ error: OFFER_PHOTO_REQUIRED }, { status: 400 });
    if (!saved) return Response.json({ error: "These photos have changed. Reopen the editor before saving." }, { status: 409 });

    after(() => prepareSmallerPhotos(next.keys, listing.photoKeys));
    after(() => syncListingPost(id));
    return Response.json({ id });
  } catch (error) {
    return authErrorResponse(error) ?? publishingRightsResponse(error) ?? Response.json({ error: "Couldn’t save the photos. Try again." }, { status: 500 });
  }
}
