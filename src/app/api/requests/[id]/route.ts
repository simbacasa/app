import { publishingTelegramErrorResponse, requirePublishingTelegram } from "@/lib/telegram-username";
import { searchAlertPreferenceAllowed } from "@/lib/search-alert-settings";
import { removeAddressesFromSearch } from "@/lib/address-check";
import { comparableCopy, keepsLaunchSearch, searchCorrection } from "@/lib/listing-edit-entitlement";
import { after } from "next/server";
import { syncSearchPost } from "@/lib/bot";
import { eq } from "drizzle-orm";
import { setRequestStatus, getRequest, updateRequest, isActiveRequest, changeSearchPeriod, SearchPeriodError } from "@/lib/requests";
import { publishingRightsResponse } from "@/lib/publishing-rights";
import { deleteOwnPost } from "@/lib/reported-post";
import { publishWithinLimit, postLimitResponse, withPostOwnerLock, type Tx } from "@/lib/post-limits";
import { getDb } from "@/db";
import { housingRequests } from "@/db/schema";
import { requestSchema } from "@/lib/validation";
import { todayInBerlin, toDayNumber } from "@/lib/dates";
import { requestPeriods } from "@/lib/request-periods";
import { claimPeriod, claimStay, StayClaimError } from "@/lib/stay-claims";
import { tellAboutClaim } from "@/lib/stay-claim-news";
import { SwapListingError } from "@/lib/swap";
import { requireApprovedMember, requirePublisher, requirePublishingOnboarding, authErrorResponse } from "@/lib/session";

/** Mark found, closed, or open again. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireApprovedMember();
    const id = Number((await params).id);
    const { status, operation, start, end, home } = (await request.json()) as {
      status?: string; operation?: unknown; start?: unknown; end?: unknown;
      /** Whose home it is. The dates are only needed when the search has no fixed ones. */
      home?: { listing?: unknown; startsOn?: unknown; endsOn?: unknown };
    };
    if (operation === "cover" || operation === "cover_all" || operation === "restore") {
      let period: { startDay: number; endDay: number } | null = null;
      if (operation !== "cover_all") {
        try {
          if (typeof start !== "string" || typeof end !== "string") throw new Error();
          const startDay = toDayNumber(start);
          const endDay = toDayNumber(end);
          if (endDay <= startDay) throw new Error();
          period = { startDay, endDay };
        } catch {
          return Response.json({ error: "Choose a move-in and a later move-out date." }, { status: 400 });
        }
      }
      const change = async (tx: Tx) => {
        const search = home && operation !== "restore" ? await getRequest(id, tx) : null;
        const result = await changeSearchPeriod(id, user.id, operation, period, tx);
        if (!search || !home) return { ...result, claim: null };
        const today = todayInBerlin();
        const dates = search.checkOut === null || search.flexibleDuration ? [claimPeriod(home.startsOn, home.endsOn)]
          : period ? [period] : requestPeriods(search).filter(block => block.endDay > today)
            .map(block => ({ startDay: Math.max(block.startDay, today), endDay: block.endDay }));
        return { ...result, claim: await claimStay(tx, user.id, Number(home.listing), dates) };
      };
      if (operation === "restore") requirePublishingOnboarding(user);
      const result = operation === "restore"
        ? await publishWithinLimit("search", user.id, { postId: id, isAlreadyActive: (tx) => isActive(tx, id), checkNewPublication: (tx) => requirePublishingTelegram(user, tx) }, change)
        : await withPostOwnerLock(user.id, change);
      const { claim } = result;
      after(async () => {
        await syncSearchPost(id);
        if (claim?.kind === "asked") await tellAboutClaim(claim.id);
      });
      return Response.json({ ok: true, connection: operation !== "restore", complete: result.complete, claim });
    }

    if (status !== "open" && status !== "found" && status !== "closed" && status !== "paused") {
      return Response.json({ error: "Unknown status." }, { status: 400 });
    }

    const existing = await getRequest(id);
    if (!existing || existing.seekerId !== user.id) {
      return Response.json({ error: "Not found." }, { status: 404 });
    }

    if (status === "paused" && existing.status !== "open") {
      return Response.json({ error: "This search cannot be paused." }, { status: 409 });
    }
    // Reopening a request whose dates have passed would only make it expire
    // again on the spot.
    if (status === "open") {
      if (existing.checkOut !== null && existing.requestedPeriods?.length === 0) {
        return Response.json({ error: "Restore a covered period or enter new dates." }, { status: 400 });
      }
      if (existing.checkOut !== null && existing.checkOut <= todayInBerlin()) {
        return Response.json({ error: "Those dates have passed. Post new dates instead." }, { status: 400 });
      }
    }

    if (status === "open") {
      requirePublishingOnboarding(user);
      await publishWithinLimit("search", user.id, { postId: id, isAlreadyActive: (tx) => isActive(tx, id), checkNewPublication: (tx) => requirePublishingTelegram(user, tx) },
        (tx) => setRequestStatus(id, user.id, status, tx));
    } else {
      await withPostOwnerLock(user.id, (tx) => setRequestStatus(id, user.id, status, tx));
    }
    after(() => syncSearchPost(id));
    return Response.json({ ok: true, connection: status === "found" && existing.status !== "found", complete: status === "found" });
  } catch (error) {
    if (error instanceof SearchPeriodError || error instanceof StayClaimError) return Response.json({ error: error.message }, { status: 400 });
    return authErrorResponse(error) ?? publishingTelegramErrorResponse(error) ?? postLimitResponse(error) ?? publishingRightsResponse(error) ?? Response.json(
      { error: "Couldn't update that." }, { status: 500 },
    );
  }
}

/** Edit a request: the same checks as posting one. */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requirePublisher();
    const id = Number((await params).id);
    const parsed = requestSchema.safeParse(await request.json());
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0]?.message ?? "Check the form and try again." },
        { status: 400 },
      );
    }
    const existing = await getRequest(id);
    if (!existing || existing.seekerId !== user.id) {
      return Response.json({ error: "Not found." }, { status: 404 });
    }
    if (parsed.data.checkOut !== null && toDayNumber(parsed.data.checkOut) <= todayInBerlin()) {
      return Response.json({ error: "Add dates that have not passed." }, { status: 400 });
    }
    if (!await searchAlertPreferenceAllowed(user, parsed.data.matchNotificationMode, parsed.data.matchNotificationTransport)) {
      return Response.json({ error: "Choose an available delivery channel for search notifications." }, { status: 400 });
    }
    // Exact addresses written into the note come out before the search is saved.
    const { search: data, addresses } = await removeAddressesFromSearch(parsed.data);
    // Saving reopens the search, so a closed or found one counts against the limit again.
    const saved = await publishWithinLimit("search", user.id,
      {
        postId: id, isAlreadyActive: (tx) => isActive(tx, id), checkNewPublication: (tx) => requirePublishingTelegram(user, tx),
        keepsLaunchPost: async (tx) => {
          const current = await getRequest(id, tx);
          return Boolean(current && keepsLaunchSearch(current, data));
        },
        isFreeCorrection: async (tx) => {
          const current = await getRequest(id, tx);
          return Boolean(current && searchCorrection(current, data, addresses));
        },
      },
      async (tx, freeCorrection) => {
        const current = await getRequest(id, tx);
        if (!current || current.seekerId !== user.id) return false;
        const baseline = freeCorrection ? {
          note: comparableCopy((current.correctionBaseline ?? current).note, addresses),
          title: comparableCopy(current.correctionBaseline?.title === undefined ? current.title : current.correctionBaseline.title, addresses),
        } : null;
        await tx.update(housingRequests).set({ correctionBaseline: baseline }).where(eq(housingRequests.id, id));
        return updateRequest(id, data, user.id, tx);
      });
    if (!saved) {
      return Response.json({ error: "Not found." }, { status: 404 });
    }
    after(() => syncSearchPost(id));
    return Response.json({ id });
  } catch (error) {
    if (error instanceof SearchPeriodError) return Response.json({ error: error.message }, { status: 409 });
    if (error instanceof SwapListingError) return Response.json({ error: error.message }, { status: 400 });
    return authErrorResponse(error) ?? publishingTelegramErrorResponse(error) ?? postLimitResponse(error) ?? publishingRightsResponse(error) ?? Response.json(
      { error: "Couldn't save that." }, { status: 500 },
    );
  }
}

/** Delete a request for good. Only its own seeker can. */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireApprovedMember();
    const id = Number((await params).id);
    if (!(await deleteOwnPost("search", id, user.id))) {
      return Response.json({ error: "Not found." }, { status: 404 });
    }
    after(() => syncSearchPost(id));
    return Response.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error) ?? postLimitResponse(error) ?? Response.json(
      { error: "Couldn't delete that." }, { status: 500 },
    );
  }
}

async function isActive(tx: Tx, id: number): Promise<boolean> {
  const [row] = await tx.select({ status: housingRequests.status, checkOut: housingRequests.checkOut })
    .from(housingRequests).where(eq(housingRequests.id, id)).limit(1);
  return row ? isActiveRequest(row) : false;
}
