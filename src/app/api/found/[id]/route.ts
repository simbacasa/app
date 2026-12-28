import { after } from "next/server";
import { onStayRecorded } from "@/lib/bot";
import { authErrorResponse, requireActivatedMember, requireApprovedMember } from "@/lib/session";
import { nobodyFound, outcomeQuestion, someoneFound, type OutcomeAnswer } from "@/lib/post-outcomes";
import { claimPeriod, StayClaimError } from "@/lib/stay-claims";
import { tellAboutClaim } from "@/lib/stay-claim-news";
import { canSelectGuest, searchGuests } from "@/lib/stays";

type Params = { params: Promise<{ id: string }> };
const refused = (error: string, status: number) => Response.json({ error }, { status });

/** The host looks for the member who stayed. */
export async function GET(request: Request, { params }: Params) {
  try {
    const user = await requireActivatedMember();
    const question = await outcomeQuestion((await params).id, user.id);
    if (question?.kind !== "offer") return new Response(null, { status: 404 });
    return Response.json({ members: await searchGuests(user.id, new URL(request.url).searchParams.get("q") ?? "") },
      { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return authErrorResponse(error) ?? refused("Couldn’t find members. Try again.", 500);
  }
}

/** The answer to "Did you find someone?" */
export async function POST(request: Request, { params }: Params) {
  try {
    const user = await requireApprovedMember();
    const { id } = await params;
    const body = (await request.json()) as { answer?: unknown; guest?: { kind?: unknown; id?: unknown }; home?: unknown; startsOn?: unknown; endsOn?: unknown };
    if (body.answer === "no") return await nobodyFound(id, user.id) ? new Response(null, { status: 204 }) : refused("You’ve already answered this.", 409);

    let answer: OutcomeAnswer;
    if (body.home === "outside") answer = { home: "outside" };
    else if (body.home !== undefined) answer = { home: Number(body.home), period: claimPeriod(body.startsOn, body.endsOn) };
    else if (body.guest?.kind === "outside") answer = { guest: { kind: "outside" }, period: claimPeriod(body.startsOn, body.endsOn) };
    else if (body.guest?.kind === "member" && typeof body.guest.id === "string" && await canSelectGuest(user.id, body.guest.id)) {
      answer = { guest: { kind: "member", id: body.guest.id }, period: claimPeriod(body.startsOn, body.endsOn) };
    } else return refused("Choose an approved SimbaCasa member.", 400);

    const result = await someoneFound(id, user.id, answer);
    if (result === "missing") return new Response(null, { status: 404 });
    if (result === "answered") return refused("You’ve already answered this.", 409);
    if (result === "overlap") return refused("These dates overlap with a stay already recorded for this home.", 409);
    const { stay, claim } = result;
    after(async () => {
      if (stay) await onStayRecorded(stay);
      if (claim?.kind === "asked") await tellAboutClaim(claim.id);
    });
    return Response.json({ claim: claim ?? null });
  } catch (error) {
    if (error instanceof StayClaimError) return refused(error.message, 400);
    return authErrorResponse(error) ?? refused("That didn’t go through. Try again.", 500);
  }
}
