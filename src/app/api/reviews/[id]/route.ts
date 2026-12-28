import { z } from "zod";
import { REPLY_MAX, SIDE_MAX } from "@/lib/experience-questions";
import { replyToReview } from "@/lib/home-sharing-experiences";
import { awaitingMarketplaceAdmission } from "@/lib/onboarding-progress";
import { saveWriterSide } from "@/lib/review-reports";
import { authErrorResponse, requireApprovedMember } from "@/lib/session";

const change = z.discriminatedUnion("action", [
  /** By the person the review is about. */
  z.object({ action: z.literal("reply"), text: z.string().trim().max(REPLY_MAX) }),
  /** By the person who wrote it, once our team has asked. */
  z.object({ action: z.literal("side"), text: z.string().trim().min(1).max(SIDE_MAX) }),
]);

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireApprovedMember();
    if (awaitingMarketplaceAdmission(member)) return new Response(null, { status: 403 });
    const id = z.coerce.number().int().min(1).max(2_147_483_647).safeParse((await params).id);
    const input = change.safeParse(await request.json().catch(() => null));
    if (!id.success || !input.success) return Response.json({ error: "Please check your text." }, { status: 400 });
    const { action, text } = input.data;
    const saved = await (action === "reply" ? replyToReview : saveWriterSide)(id.data, member.id, text);
    return saved ? new Response(null, { status: 204 })
      : Response.json({ error: action === "reply" ? "This review isn’t shown any more." : "Our team has already decided." }, { status: 409 });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "That didn’t go through. Try again." }, { status: 500 });
  }
}
