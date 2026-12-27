import { after } from "next/server";
import { z } from "zod";
import { authErrorResponse, requireApprovedMember, requirePublishingOnboarding } from "@/lib/session";
import { syncListingPost } from "@/lib/bot";
import { toDayNumber } from "@/lib/dates";
import { cancelExperiencePeriod, changeExperienceDates, confirmedExperienceReview, denyExperience, submitExperience, undoExperienceDenial } from "@/lib/home-sharing-experiences";
import { postLimitResponse } from "@/lib/post-limits";
import { putDatesBack } from "@/lib/stay-dates";
import { onStayCancelled, onStayDatesChanged, onStayDenied } from "@/lib/stay-news";
import { awaitingMarketplaceAdmission } from "@/lib/onboarding-progress";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireApprovedMember();
    if (awaitingMarketplaceAdmission(member)) return new Response(null, { status: 403 });
    const id = z.uuid().safeParse((await params).id);
    const input = confirmedExperienceReview.safeParse(await request.json().catch(() => null));
    if (!id.success || !input.success) return Response.json({ error: "Please check your answers." }, { status: 400 });
    const status = await submitExperience(id.data, member.id, input.data);
    if (status === "missing") return new Response(null, { status: 404 });
    if (status === "closed") return Response.json({ error: "This review can no longer be edited." }, { status: 409 });
    return Response.json({ status });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "We couldn't save your experience. Try again." }, { status: 500 });
  }
}

const period = z.number().int().positive();
const change = z.discriminatedUnion("action", [
  z.object({ action: z.literal("cancel"), period }),
  z.object({ action: z.literal("dates"), period, startsOn: z.iso.date(), endsOn: z.iso.date() }),
  z.object({ action: z.literal("deny") }),
  z.object({ action: z.literal("undo-deny") }),
  z.object({ action: z.literal("put-back") }),
]);

const done = () => new Response(null, { status: 204 });
const refused = (error: string, status = 409) => Response.json({ error }, { status });
const missing = () => new Response(null, { status: 404 });

/** Everything either of the two can change about a stay, except the review. The other person is told. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireApprovedMember();
    if (awaitingMarketplaceAdmission(member)) return new Response(null, { status: 403 });
    const id = z.uuid().safeParse((await params).id);
    const input = change.safeParse(await request.json().catch(() => null));
    if (!id.success || !input.success) return refused("Please check the dates.", 400);
    const wanted = input.data;
    switch (wanted.action) {
      case "cancel": {
        const result = await cancelExperiencePeriod(id.data, wanted.period, member.id);
        if (result === "closed") return refused("This stay has already started. You can change its dates instead.");
        if (result === "cancelled") after(() => onStayCancelled(wanted.period));
        return done();
      }
      case "dates": {
        const result = await changeExperienceDates(id.data, wanted.period, member.id, toDayNumber(wanted.startsOn), toDayNumber(wanted.endsOn));
        if (result === "closed") return refused("The dates of this stay can’t be changed any more.");
        if (result === "invalid") return refused("Choose days within the recorded stay. The move-out day can be today or later.", 400);
        if (result === "changed") after(() => onStayDatesChanged(wanted.period, member.id));
        return done();
      }
      case "deny": {
        const result = await denyExperience(id.data, member.id);
        if (result.status === "missing") return missing();
        if (result.status === "closed") return refused("This can’t be changed any more. Tell our team if something isn’t right.");
        const { stay, cancelled, agreed } = result;
        after(async () => {
          if (cancelled.length) await onStayCancelled(cancelled[0]);
          if (stay !== null && !agreed) await onStayDenied(stay, member.id);
        });
        return done();
      }
      case "undo-deny": {
        const result = await undoExperienceDenial(id.data, member.id);
        return result === "saved" ? done() : result === "missing" ? missing() : refused("This can’t be changed any more.");
      }
      case "put-back": {
        requirePublishingOnboarding(member);
        const result = await putDatesBack(id.data, member.id);
        if (result.status === "none") return refused("These dates aren’t free any more.");
        if (result.status === "hidden") return refused("Our team has hidden this post. Contact us before you put it back online.", 403);
        if ("listingId" in result) after(() => syncListingPost(result.listingId));
        return Response.json({ status: result.status });
      }
    }
  } catch (error) {
    return authErrorResponse(error) ?? postLimitResponse(error) ?? refused("That didn’t go through. Try again.", 500);
  }
}
