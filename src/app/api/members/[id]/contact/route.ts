import { revealMemberContact } from "@/lib/contact";
import { authErrorResponse, isMember, MembershipRequiredError, requireIdentityApplicant, requireVerifiedContact } from "@/lib/session";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const viewer = await requireIdentityApplicant();
    if (!isMember(viewer)) throw new MembershipRequiredError();
    requireVerifiedContact(viewer);

    const { id } = await params;
    const result = await revealMemberContact({ kind: "profile", id }, viewer.id);
    if (!result.ok) {
      const status = result.reason === "rate_limited" ? 429 : result.reason === "not_found" ? 404 : 409;
      return Response.json({ error: result.message }, { status });
    }
    return Response.json(result.contact, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "Couldn’t open contact just now." }, { status: 500 });
  }
}
