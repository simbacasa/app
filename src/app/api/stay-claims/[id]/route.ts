import { after } from "next/server";
import { z } from "zod";
import { onStayClaimForTeam, syncListingPost } from "@/lib/bot";
import { authErrorResponse, requireApprovedMember } from "@/lib/session";
import { awaitingMarketplaceAdmission } from "@/lib/onboarding-progress";
import { askTeam, claimPeriods, confirmClaim, declineClaim, StayClaimError, withdrawClaim } from "@/lib/stay-claims";
import { tellAboutClaim } from "@/lib/stay-claim-news";

const change = z.discriminatedUnion("action", [
  z.object({ action: z.literal("confirm"), startsOn: z.string().optional(), endsOn: z.string().optional(), periods: z.array(z.unknown()).optional() }),
  z.object({ action: z.literal("decline") }),
  z.object({ action: z.literal("ask-team"), note: z.string().trim().max(1000).default("") }),
  z.object({ action: z.literal("withdraw") }),
]);
const refused = (error: string, status = 409) => Response.json({ error }, { status });
const tooLate = () => refused("This has changed in the meantime. Reload the page.");

/** The host answers. The guest asks our team or takes it back. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireApprovedMember();
    if (awaitingMarketplaceAdmission(member)) return new Response(null, { status: 403 });
    const { id } = await params;
    const input = change.safeParse(await request.json().catch(() => null));
    if (!input.success) return refused("Please check your answer.", 400);
    switch (input.data.action) {
      case "confirm": {
        const { startsOn, periods } = input.data;
        const result = await confirmClaim(id, { host: member.id }, startsOn || periods ? claimPeriods(input.data) : undefined);
        if (result.status === "missing") return new Response(null, { status: 404 });
        if (result.status === "move-out") return refused("Add the move-out day.", 400);
        if (result.status === "overlap") return refused("These dates overlap with a stay already recorded for this home.");
        if (result.status !== "confirmed") return tooLate();
        const { arrangement, listingId } = result;
        after(async () => {
          if (listingId !== null) await syncListingPost(listingId);
          await tellAboutClaim(id);
        });
        return Response.json({ arrangement });
      }
      case "decline":
        if (!await declineClaim(id, member.id)) return tooLate();
        after(() => tellAboutClaim(id));
        break;
      case "ask-team":
        if (!await askTeam(id, member.id, input.data.note)) return tooLate();
        after(() => onStayClaimForTeam());
        break;
      case "withdraw":
        if (!await withdrawClaim(id, member.id)) return tooLate();
        break;
    }
    return new Response(null, { status: 204 });
  } catch (error) {
    if (error instanceof StayClaimError) return refused(error.message, 400);
    return authErrorResponse(error) ?? refused("That didn’t go through. Try again.", 500);
  }
}
