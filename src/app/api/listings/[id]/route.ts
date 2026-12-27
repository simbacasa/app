import { offerHasAvailability } from "@/lib/post-discovery";
import { publishingTelegramErrorResponse, requirePublishingTelegram } from "@/lib/telegram-username";
import { checkNewListingPhotos } from "@/lib/photo-validation";
import { removeAddressesFromListing } from "@/lib/address-check";
import { coveredNights, holdOfferNights } from "@/lib/stay-dates";
import { randomUUID } from "node:crypto";
import { comparableCopy, keepsLaunchOffer, offerCorrection } from "@/lib/listing-edit-entitlement";
import { and, eq, gt, isNull, lt, or } from "drizzle-orm";
import { after } from "next/server";
import { notifyListingMatches, trackOfferMatchEdit } from "@/lib/match-notifications";
import { syncListingPost, removeListingPost, onStayRecorded } from "@/lib/bot";
import { canSelectGuest, recordStay, searchGuests, type GuestChoice } from "@/lib/stays";
import { todayInBerlin, toDayNumber } from "@/lib/dates";
import { getDb } from "@/db";
import { availabilityBlocks, flexibleDays, listingPhotos, listings, stays } from "@/db/schema";
import { publishingRightsResponse } from "@/lib/publishing-rights";
import { deleteOwnPost } from "@/lib/reported-post";
import { publishWithinLimit, postLimitResponse, withPostOwnerLock, type Tx } from "@/lib/post-limits";
import { mergeBlocks, pruneFlexibleDays, removeBookedNights } from "@/lib/blocks";
import { listingSchemaForEdit } from "@/lib/validation";
import {
  saveListing, getListing, setListingStatus,
  activeListingCount, MAX_ACTIVE_LISTINGS, TOO_MANY_LISTINGS,
} from "@/lib/listings";
import { geocodeOfferEditLocation, retainOfferLocation } from "@/lib/geo";
import { deletePhoto, listingPhotoError, OFFER_PHOTO_REQUIRED } from "@/lib/photos";
import { requireActivatedMember, requireApprovedMember, requirePublisher, requirePublishingOnboarding, authErrorResponse } from "@/lib/session";
import { Refusal } from "@/lib/refusal";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireActivatedMember();
    const id = Number((await params).id);
    const [listing] = await getDb().select({ hostId: listings.hostId, status: listings.status })
      .from(listings).where(eq(listings.id, id)).limit(1);
    if (listing?.hostId !== user.id || listing.status !== "published") {
      return Response.json({ error: "No active listing found." }, { status: 404 });
    }

    const query = new URL(request.url).searchParams.get("guest") ?? "";
    return Response.json({ members: await searchGuests(user.id, query) }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json(
      { error: "Couldn't find members. Try again." }, { status: 500 },
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requirePublisher();
    const id = Number((await params).id);

    const existing = await getListing(id);
    if (!existing) return Response.json({ error: "Not found." }, { status: 404 });
    if (existing.hostId !== user.id) {
      return Response.json({ error: "That isn't your listing." }, { status: 403 });
    }
    // An admin hid it: saving must not put it back up.
    if (existing.status === "hidden") {
      return Response.json({ error: HIDDEN_BY_ADMIN }, { status: 403 });
    }

    const parsed = listingSchemaForEdit(existing.title).safeParse(await request.json());
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0]?.message ?? "Check the form and try again." },
        { status: 400 },
      );
    }

    const photoError = listingPhotoError(parsed.data.photoKeys, user.id, existing.photoKeys);
    if (photoError) return Response.json({ error: photoError }, { status: 400 });

    if (!parsed.data.openEndedStart && !parsed.data.blocks.some((block) => toDayNumber(block.end) > todayInBerlin())) {
      return Response.json({ error: "Add availability that has not passed." }, { status: 400 });
    }
    // Saving an archived or taken place puts it back up, so then it counts
    // against the limit like a new one. Editing one that's up doesn't.
    // (Early answer; the binding check is in the transaction below.)
    if (existing.status !== "published" && await activeListingCount(user.id, id) >= MAX_ACTIVE_LISTINGS) {
      return Response.json({ error: TOO_MANY_LISTINGS }, { status: 409 });
    }

    const geo = await geocodeOfferEditLocation(parsed.data.publicLocation, existing);
    if (!geo.ok) return Response.json({ error: geo.message }, { status: 400 });

    if (!await checkNewListingPhotos(parsed.data.photoKeys, existing.photoKeys)) {
      return Response.json({ error: "One or more photographs could not be verified. Upload them again before saving." }, { status: 400 });
    }

    // Exact addresses written into the text come out before the post is saved.
    const { listing: data, addresses } = await removeAddressesFromListing(parsed.data);
    const located = { ...data, publicLocation: {
      city: geo.result.city, country: geo.result.country, neighbourhood: geo.result.publicLocation?.neighbourhood ?? null,
    } };
    const saved = await publishWithinLimit("offer", user.id, {
      postId: id,
      isAlreadyActive: (tx) => isPublished(tx, id),
      checkNewPublication: (tx) => requirePublishingTelegram(user, tx),
      keepsLaunchPost: async (tx) => {
        const current = await getListing(id, tx);
        return Boolean(current && keepsLaunchOffer(current, located));
      },
      isFreeCorrection: async (tx) => {
        const current = await getListing(id, tx);
        return Boolean(current && offerCorrection(current, located, addresses));
      },
    }, async (tx, freeCorrection) => {
      const [previous] = await tx.select({ matchRevision: listings.matchChangedAt }).from(listings).where(eq(listings.id, id)).for("update");
      const current = await getListing(id, tx);
      if (!previous || !current || current.hostId !== user.id || current.status === "hidden" || current.address !== existing.address
        || ("reuseStored" in geo.result && !retainOfferLocation(parsed.data.publicLocation, current))) return false;
      const originalCopy = current.correctionBaseline ?? current;
      const baseline = freeCorrection ? {
        title: comparableCopy(originalCopy.title, addresses),
        description: comparableCopy(originalCopy.description, addresses),
        summary: comparableCopy(originalCopy.summary, addresses),
      } : null;
      await tx.update(listings).set({ correctionBaseline: baseline }).where(eq(listings.id, id));
      await saveListing(data, geo.result, user.id, id, tx, () => trackOfferMatchEdit(tx, id, user.id));
      const [updated] = await tx.select({ matchRevision: listings.matchChangedAt }).from(listings).where(eq(listings.id, id));
      return { matchChanged: previous.matchRevision !== updated.matchRevision };
    });
    if (saved === false) {
      return Response.json({ error: "The post changed. Reload the page before saving." }, { status: 409 });
    }
    after(() => syncListingPost(id));
    if (saved.matchChanged) after(async () => { await notifyListingMatches(id, true); });
    return Response.json({ id });
  } catch (error) {
    return authErrorResponse(error) ?? publishingTelegramErrorResponse(error) ?? postLimitResponse(error) ?? publishingRightsResponse(error) ?? Response.json(
      { error: "Couldn't save that." }, { status: 500 },
    );
  }
}

const HIDDEN_BY_ADMIN = "An admin has hidden this place. Ask an admin before putting it back up.";

class MissingOfferPhotoError extends Refusal {}

/** Mark taken or archived. Hosts don't hard-delete: links stay meaningful. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireApprovedMember();
    const id = Number((await params).id);
    const { status, guest, startsOn, endsOn, coverage, openBlocks } = (await request.json()) as {
      status?: string; guest?: GuestChoice; startsOn?: string | null; endsOn?: string | null; coverage?: "full" | "partial"; openBlocks?: unknown;
    };

    if (status !== "taken" && status !== "published" && status !== "archived" && status !== "paused") {
      return Response.json({ error: "Unknown status." }, { status: 400 });
    }

    const existing = await getListing(id);
    if (!existing || existing.hostId !== user.id) {
      return Response.json({ error: "Not found." }, { status: 404 });
    }
    if (existing.status === "hidden") {
      return Response.json({ error: HIDDEN_BY_ADMIN }, { status: 403 });
    }
    if (status === "published" && existing.status !== "published"
        && await activeListingCount(user.id, id) >= MAX_ACTIVE_LISTINGS) {
      return Response.json({ error: TOO_MANY_LISTINGS }, { status: 409 });
    }

    if (status === "taken" && guest) {
      if (guest.kind === "member") {
        if (typeof guest.id !== "string" || !await canSelectGuest(user.id, guest.id)) {
          return Response.json({ error: "Choose an approved SimbaCasa member." }, { status: 400 });
        }
      } else if (guest.kind !== "outside" && guest.kind !== "unsaid") {
        return Response.json({ error: "Say who's staying." }, { status: 400 });
      }
    }

    let startDay: number | null;
    let endDay: number | null;
    try {
      startDay = startsOn == null ? null : toDayNumber(startsOn);
      endDay = endsOn == null ? null : toDayNumber(endsOn);
    } catch {
      return Response.json({ error: "Check the move-in and move-out dates." }, { status: 400 });
    }
    // The move-out day of an open-ended home can be added later, on the stay's own page.
    const openEnded = existing.openEndedStartDay != null;
    if (status === "taken" && startDay !== null && (!guest || (endDay === null ? !openEnded : startDay >= endDay))) {
      return Response.json({ error: "Choose a move-in and a later move-out date." }, { status: 400 });
    }

    if (coverage !== undefined && (status !== "taken" || !guest ||
        (coverage === "full" ? !Array.isArray(openBlocks) :
          coverage !== "partial" || startDay === null || endDay === null))) {
      return Response.json({ error: "Choose which dates are now covered." }, { status: 400 });
    }

    let stayId: number | null = null;
    if (status === "published") {
      requirePublishingOnboarding(user);
      const republished = await publishWithinLimit("offer", user.id, { postId: id, isAlreadyActive: (tx) => isPublished(tx, id), checkNewPublication: (tx) => requirePublishingTelegram(user, tx) },
        async (tx) => {
          const [current] = await tx.select({ status: listings.status, fixedStayCents: listings.fixedStayCents, pausedReason: listings.pausedReason, openEndedStartDay: listings.openEndedStartDay }).from(listings)
            .where(and(eq(listings.id, id), eq(listings.hostId, user.id))).for("update");
          if (!current || current.status === "hidden" || current.pausedReason === "pricing_review") return false;
          const [futureBlock] = await tx.select({ id: availabilityBlocks.id }).from(availabilityBlocks)
            .where(and(eq(availabilityBlocks.listingId, id), gt(availabilityBlocks.endDay, todayInBerlin()))).limit(1);
          if (!futureBlock && current.openEndedStartDay === null) return false;
          const [photo] = await tx.select({ id: listingPhotos.id }).from(listingPhotos)
            .where(eq(listingPhotos.listingId, id)).limit(1);
          if (!photo) throw new MissingOfferPhotoError(OFFER_PHOTO_REQUIRED);
          await setListingStatus(id, user.id, status, tx);
          return true;
        });
      if (!republished) return Response.json({ error: "No available dates are left. Create a new post for other dates." }, { status: 409 });
    } else {
      const result = await withPostOwnerLock(user.id, async (tx) => {
        const [current] = await tx.select({ status: listings.status, fixedStayCents: listings.fixedStayCents, pausedReason: listings.pausedReason, openEndedStartDay: listings.openEndedStartDay }).from(listings)
          .where(and(eq(listings.id, id), eq(listings.hostId, user.id))).for("update").limit(1);
        if (!current || current.status === "hidden") return false;
        if (status === "paused") {
          if (current.openEndedStartDay === null || current.status !== "published") return false;
          await setListingStatus(id, user.id, status, tx);
          return null;
        }
        if (status === "archived") {
          await setListingStatus(id, user.id, status, tx);
          return null;
        }
        if (current.status !== "published" && current.status !== "paused") return false;

        const recorded = (periods: { startDay: number; endDay: number }[]) => tx.select({ id: stays.id }).from(stays)
          .where(and(eq(stays.listingId, id), isNull(stays.cancelledAt), eq(stays.denied, false), or(...periods.map((period) =>
            and(lt(stays.startsOn, period.endDay), gt(stays.endsOn, period.startDay)))))).limit(1);
        if (current.openEndedStartDay !== null && startDay !== null
            && (await recorded([{ startDay, endDay: endDay ?? startDay + 1 }])).length) return "overlap" as const;

        if (coverage === "full" || (startDay !== null && endDay !== null && current.openEndedStartDay === null)) {
          const previous = await tx.select().from(availabilityBlocks).where(eq(availabilityBlocks.listingId, id));
          const today = todayInBerlin();
          const open = mergeBlocks(previous).filter((block) => block.endDay > today);
          // An entire period that began before today starts today. Nobody stayed on the days that passed.
          const periods = coverage === "full" ? open.map((block) => ({ startDay: Math.max(block.startDay, today), endDay: block.endDay }))
            : [{ startDay: startDay!, endDay: endDay! }];
          if (coverage === "full" && (!open.length || !Array.isArray(openBlocks) ||
              open.length !== openBlocks.length || open.some((block, index) =>
                block.startDay !== openBlocks[index]?.startDay || block.endDay !== openBlocks[index]?.endDay))) return false;
          if (coverage === "partial" && !open.some((block) =>
            block.startDay < endDay! && startDay! < block.endDay)) return false;
          if ((await recorded(periods)).length) return "overlap" as const;
          const remaining = coverage === "full" ? [] : periods.reduce((blocks, period) => removeBookedNights(blocks, period), open);
          const flexible = await tx.select({ day: flexibleDays.day }).from(flexibleDays)
            .where(eq(flexibleDays.listingId, id));
          await tx.delete(availabilityBlocks).where(eq(availabilityBlocks.listingId, id));
          if (remaining.length) await tx.insert(availabilityBlocks).values(remaining.map((block) => ({ ...block, listingId: id })));
          await tx.delete(flexibleDays).where(eq(flexibleDays.listingId, id));
          const keptDays = pruneFlexibleDays(flexible.map(({ day }) => day), remaining);
          if (keptDays.length) await tx.insert(flexibleDays).values(keptDays.map((day) => ({ listingId: id, day })));
          if (remaining.some((block) => block.endDay > todayInBerlin())) {
            const bookedOpenDates = previous.some((block) => periods.some((period) =>
              period.startDay < block.endDay && block.startDay < period.endDay));
            await tx.update(listings).set({
              updatedAt: Date.now(),
              matchChangedAt: Date.now(),
              ...(current.fixedStayCents !== null ? { status: "paused" as const, pausedReason: "pricing_review" as const } : {}),
              ...(bookedOpenDates ? { availabilityConfirmedAt: new Date() } : {}),
            }).where(eq(listings.id, id));
          } else {
            await setListingStatus(id, user.id, "taken", tx);
          }
          if (guest && coverage === "full") {
            let firstStayId: number | null = null;
            const arrangementId = randomUUID();
            for (const period of periods) {
              const stay = await recordStay(id, user.id, guest, period.endDay, tx, period.startDay, arrangementId);
              await holdOfferNights(tx, stay, [period]);
              firstStayId ??= stay;
            }
            return { firstStayId, periods };
          }
          if (guest) {
            const stay = await recordStay(id, user.id, guest, endDay, tx, startDay);
            await holdOfferNights(tx, stay, coveredNights(open, periods[0]));
            return stay;
          }
        } else {
          if (guest) {
            await tx.delete(availabilityBlocks).where(eq(availabilityBlocks.listingId, id));
            await tx.delete(flexibleDays).where(eq(flexibleDays.listingId, id));
          }
          await setListingStatus(id, user.id, "taken", tx);
        }

        return guest ? recordStay(id, user.id, guest, endDay, tx, startDay) : null;
      });
      if (result === "overlap") return Response.json({ error: "These dates overlap with a stay already recorded for this home." }, { status: 409 });
      if (result === false) return Response.json({ error: "Those dates are no longer available. Reload to see the remaining dates." }, { status: 409 });
      if (result !== null && typeof result === "object") {
        stayId = result.firstStayId;
      } else {
        stayId = result;
      }
    }
    after(async () => {
      await syncListingPost(id);
      if (stayId !== null) await onStayRecorded(stayId);
    });
    return Response.json({ ok: true, connection: stayId !== null && guest?.kind === "member", partial: coverage === "partial" });
  } catch (error) {
    if (error instanceof MissingOfferPhotoError) return Response.json({ error: error.message }, { status: 400 });
    return authErrorResponse(error) ?? publishingTelegramErrorResponse(error) ?? postLimitResponse(error) ?? publishingRightsResponse(error) ?? Response.json(
      { error: "Couldn't update that." }, { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireApprovedMember();
    const id = Number((await params).id);

    const existing = await getListing(id);
    if (!existing) return Response.json({ error: "Not found." }, { status: 404 });
    if (existing.hostId !== user.id) {
      return Response.json({ error: "That isn't your listing." }, { status: 403 });
    }

    // Cascades to blocks, flexible days and photos via the schema's foreign keys.
    if (!await deleteOwnPost("offer", id, user.id)) return Response.json({ error: "Not found." }, { status: 404 });
    after(async () => {
      await removeListingPost(id, existing.telegramMessageId);
      // The rows are gone with the listing; the files would otherwise stay in R2.
      await Promise.allSettled(existing.photoKeys.map((key) => deletePhoto(key)));
    });
    return Response.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error) ?? postLimitResponse(error) ?? Response.json(
      { error: "Couldn't delete that." }, { status: 500 },
    );
  }
}

async function isPublished(tx: Tx, id: number): Promise<boolean> {
  const [row] = await tx.select({ id: listings.id }).from(listings)
    .where(and(eq(listings.id, id), eq(listings.status, "published"), offerHasAvailability(todayInBerlin())))
    .limit(1);
  return Boolean(row);
}
