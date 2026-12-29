import { after } from "next/server";
import { authErrorResponse, requireActivatedMember } from "@/lib/session";
import { withPostOwnerLock } from "@/lib/post-limits";
import { claimPeriods, claimStay, homesForGuest, StayClaimError } from "@/lib/stay-claims";
import { tellAboutClaim } from "@/lib/stay-claim-news";

/** Homes to choose from: without a search term those whose host the member contacted. */
export async function GET(request: Request) {
  try {
    const user = await requireActivatedMember();
    const term = new URL(request.url).searchParams.get("q");
    return Response.json({ members: await homesForGuest(user.id, term ?? undefined) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "Couldn’t find homes. Try again." }, { status: 500 });
  }
}

/** A guest tells us whose home they stay in. */
export async function POST(request: Request) {
  try {
    const user = await requireActivatedMember();
    const { listing, ...dates } = (await request.json()) as { listing?: unknown; startsOn?: unknown; endsOn?: unknown; periods?: unknown };
    const periods = claimPeriods(dates);
    const claim = await withPostOwnerLock(user.id, tx => claimStay(tx, user.id, Number(listing), periods));
    if (claim.kind === "asked") after(() => tellAboutClaim(claim.id));
    return Response.json({ claim });
  } catch (error) {
    if (error instanceof StayClaimError) return Response.json({ error: error.message }, { status: 400 });
    return authErrorResponse(error) ?? Response.json({ error: "That didn’t go through. Try again." }, { status: 500 });
  }
}
