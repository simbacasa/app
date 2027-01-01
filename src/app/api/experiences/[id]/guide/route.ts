import { after } from "next/server";
import { z } from "zod";
import { guestHouseGuide, leaveGuestNote, shareHouseGuide } from "@/lib/house-guide";
import { houseGuidePdfResponse } from "@/lib/house-guide-pdf";
import { GUEST_NOTE_MAX } from "@/lib/house-notes";
import { awaitingMarketplaceAdmission } from "@/lib/onboarding-progress";
import { authErrorResponse, requireApprovedMember } from "@/lib/session";
import { onGuestNoteLeft, onHouseGuideShared } from "@/lib/stay-news";

type Context = { params: Promise<{ id: string }> };
const failed = () => Response.json({ error: "That didn’t go through. Try again." }, { status: 500 });
const answer = (status: number) => new Response(null, { status });

async function open({ params }: Context) {
  const member = await requireApprovedMember();
  const id = z.uuid().safeParse((await params).id);
  return { member, id: id.success && !awaitingMarketplaceAdmission(member) ? id.data : null };
}

/** The guest's copy, to print. */
export async function GET(_request: Request, context: Context) {
  try {
    const { member, id } = await open(context);
    const guide = id && await guestHouseGuide(id, member.id);
    return guide ? await houseGuidePdfResponse(guide.notes, guide.host, guide.place) : answer(404);
  } catch (error) { return authErrorResponse(error) ?? failed(); }
}

/** The host shares the guide with this guest, or stops. */
export async function PATCH(request: Request, context: Context) {
  try {
    const { member, id } = await open(context);
    const input = z.object({ open: z.boolean() }).safeParse(await request.json().catch(() => null));
    if (!id) return answer(404);
    if (!input.success) return answer(400);
    const result = await shareHouseGuide(id, member.id, input.data.open);
    if (result === "opened") after(() => onHouseGuideShared(id));
    return answer(result === "missing" ? 404 : result === "closed" ? 409 : 204);
  } catch (error) { return authErrorResponse(error) ?? failed(); }
}

/** The guest leaves the host a few words. */
export async function POST(request: Request, context: Context) {
  try {
    const { member, id } = await open(context);
    const input = z.object({ text: z.string().trim().max(GUEST_NOTE_MAX) }).safeParse(await request.json().catch(() => null));
    if (!id) return answer(404);
    if (!input.success) return answer(400);
    const result = await leaveGuestNote(id, member.id, input.data.text);
    if (result === "left") after(() => onGuestNoteLeft(id));
    return answer(result === "missing" ? 404 : 204);
  } catch (error) { return authErrorResponse(error) ?? failed(); }
}
