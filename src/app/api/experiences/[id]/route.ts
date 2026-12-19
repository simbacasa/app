import { z } from "zod";
import { authErrorResponse, requireApprovedMember } from "@/lib/session";
import { cancelExperiencePeriod, confirmedExperienceReview, submitExperience } from "@/lib/home-sharing-experiences";
import { awaitingMarketplaceAdmission } from "@/lib/onboarding-progress";
import { experiencesEnabled } from "@/lib/pilot-flags";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!experiencesEnabled()) return new Response(null, { status: 404 });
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

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireApprovedMember();
    if (awaitingMarketplaceAdmission(member)) return new Response(null, { status: 403 });
    const id = z.uuid().safeParse((await params).id);
    const input = z.object({ period: z.number().int().positive() }).safeParse(await request.json().catch(() => null));
    if (!id.success || !input.success) return new Response(null, { status: 400 });
    const cancelled = await cancelExperiencePeriod(id.data, input.data.period, member.id);
    return new Response(null, { status: cancelled ? 204 : 409 });
  } catch (error) {
    return authErrorResponse(error) ?? new Response(null, { status: 500 });
  }
}
