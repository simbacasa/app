import { z } from "zod";
import { hostHouseGuide, housePlace, saveHouseGuide } from "@/lib/house-guide";
import { houseGuidePdfResponse } from "@/lib/house-guide-pdf";
import { houseNotesSchema } from "@/lib/house-notes";
import { awaitingMarketplaceAdmission } from "@/lib/onboarding-progress";
import { authErrorResponse, requireApprovedMember } from "@/lib/session";

type Context = { params: Promise<{ id: string }> };
const listingId = async ({ params }: Context) => z.coerce.number().int().positive().max(2_147_483_647).safeParse((await params).id);

/** The host's own copy, to print. */
export async function GET(_request: Request, context: Context) {
  try {
    const member = await requireApprovedMember();
    if (awaitingMarketplaceAdmission(member)) return new Response(null, { status: 403 });
    const id = await listingId(context);
    const home = id.success ? await hostHouseGuide(id.data, member.id) : null;
    if (!home?.notes.length) return new Response(null, { status: 404 });
    return await houseGuidePdfResponse(home.notes, member.name?.trim().split(/\s+/)[0] || "your host", housePlace(home));
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "We couldn’t make the PDF. Try again." }, { status: 500 });
  }
}

export async function PUT(request: Request, context: Context) {
  try {
    const member = await requireApprovedMember();
    if (awaitingMarketplaceAdmission(member)) return new Response(null, { status: 403 });
    const id = await listingId(context);
    const body = await request.json().catch(() => null);
    const notes = houseNotesSchema.safeParse(body?.notes);
    if (!id.success || !notes.success) return Response.json({ error: "Please check your notes." }, { status: 400 });
    return new Response(null, { status: await saveHouseGuide(id.data, member.id, notes.data) ? 204 : 404 });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "Couldn’t save that. Try again." }, { status: 500 });
  }
}
