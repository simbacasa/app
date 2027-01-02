import { catchUp } from "@/lib/catch-up";
import { publishingTelegramErrorResponse, requirePublishingTelegram } from "@/lib/telegram-username";
import { consumePublicationDraft, draftConflictResponse } from "@/lib/account-drafts";
import { syncListingPost } from "@/lib/bot";
import { notifyListingMatches } from "@/lib/match-notifications";
import { checkNewListingPhotos } from "@/lib/photo-validation";
import { prepareSmallerPhotos } from "@/lib/smaller-photos";
import { enqueueArtworkForPost } from "@/lib/city-artwork-jobs";
import { notifyNewPublication } from "@/lib/telegram-membership";
import { getDb } from "@/db";
import { readUtilityStatus } from "@/lib/utilities";
import { listingPhotoError } from "@/lib/photos";
import { after } from "next/server";
import { listingSchema } from "@/lib/validation";
import { hasHomeOfferConfirmations, homeOfferConfirmationsCopy } from "@/lib/home-offer-confirmations";
import { saveListing, activeListingCount, MAX_ACTIVE_LISTINGS, TOO_MANY_LISTINGS } from "@/lib/listings";
import { LISTING_PAST_START_MESSAGE, validNewListingDates } from "@/lib/listing-rules";
import { publishingNow, publishingRightsResponse } from "@/lib/publishing-rights";
import { activeOfferInCity, findPublicationAttempt, publicationAttempt, publishOnce, postLimitResponse } from "@/lib/post-limits";
import { geocodePublicLocation } from "@/lib/geo";
import { removeAddressesFromListing } from "@/lib/address-check";
import { requireUser, requirePublisher, authErrorResponse } from "@/lib/session";

export const maxDuration = 180;

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const params = new URL(request.url).searchParams;
    const city = params.get("city")?.trim() ?? "";
    const country = params.get("country") ?? "";
    const id = Number(params.get("except"));
    if (!city || city.length > 100 || !/^[A-Z]{2}$/.test(country)) {
      return Response.json({ error: "Choose a city." }, { status: 400 });
    }
    const conflict = await activeOfferInCity(getDb(), user.id, city, country,
      Number.isInteger(id) && id > 0 && id <= 2_147_483_647 ? id : undefined);
    return Response.json({ conflict }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "Couldn’t check city availability." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requirePublisher();
    const attempt = publicationAttempt(request);
    if (attempt) {
      const existing = await findPublicationAttempt(getDb(), "offer", user.id, attempt);
      if (existing !== undefined) return Response.json({ id: existing, created: false });
    }
    // Early answer before geocoding; the binding check is in the transaction below.
    if (!attempt && await activeListingCount(user.id) >= MAX_ACTIVE_LISTINGS) {
      return Response.json({ error: TOO_MANY_LISTINGS }, { status: 409 });
    }

    const body: unknown = await request.json();
    if (!hasHomeOfferConfirmations(body)) {
      const de = new URL(request.url).searchParams.get("lang") === "de";
      return Response.json({ error: homeOfferConfirmationsCopy[de ? "de" : "en"].required }, { status: 400 });
    }
    const parsed = listingSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0]?.message ?? "Check the form and try again." },
        { status: 400 },
      );
    }

    if (readUtilityStatus(parsed.data.utilityStatus, parsed.data.utilitiesIncluded) === null || !parsed.data.mandatoryCosts) {
      return Response.json({ error: "Confirm whether utilities are included and whether additional mandatory costs apply." }, { status: 400 });
    }

    const photoError = listingPhotoError(parsed.data.photoKeys, user.id);
    if (photoError) return Response.json({ error: photoError }, { status: 400 });

    const now = publishingNow();
    if (!parsed.data.blocks.every((block) => validNewListingDates(block, now))) {
      return Response.json({ error: LISTING_PAST_START_MESSAGE }, { status: 400 });
    }

    await requirePublishingTelegram(user);

    // Geocoded once, here — never on page view. Anywhere in the world.
    const geo = await geocodePublicLocation(parsed.data.publicLocation);
    if (!geo.ok) {
      return Response.json({ error: geo.message }, { status: 400 });
    }

    if (!await checkNewListingPhotos(parsed.data.photoKeys)) {
      return Response.json({ error: "One or more photos could not be verified. Upload them again before saving." }, { status: 400 });
    }

    // Exact addresses written into the text come out before the post is saved.
    const { listing: data } = await removeAddressesFromListing(parsed.data);
    const { id, created } = await publishOnce("offer", user.id, attempt,
      async tx => {
        await consumePublicationDraft(tx, user.id, "offer", attempt, body);
        return saveListing({ ...data, flexibleDays: [] }, geo.result, user.id, undefined, tx);
      });
    if (created) after(() => prepareSmallerPhotos(parsed.data.photoKeys));
    if (created) after(() => enqueueArtworkForPost("offer", id));
    if (created) after(async () => { await syncListingPost(id); await catchUp(); });
    if (created) after(async () => { await notifyListingMatches(id); });
    if (created) after(async () => {
      await notifyNewPublication(user.id, "offer", id, data.title, attempt);
    });
    return Response.json({ id, created });
  } catch (error) {
    return authErrorResponse(error) ?? publishingTelegramErrorResponse(error) ?? draftConflictResponse(error) ?? postLimitResponse(error) ?? publishingRightsResponse(error) ?? Response.json(
      { error: "Couldn't save that." }, { status: 500 },
    );
  }
}
