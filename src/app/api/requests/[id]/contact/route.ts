import { revealContact } from "@/lib/contact";
import { requireIdentityApplicant, requireVerifiedContact, authErrorResponse, isMember, MembershipRequiredError } from "@/lib/session";

/** Verified members can reveal the seeker’s Telegram contact. */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireIdentityApplicant();
    if (!isMember(user)) throw new MembershipRequiredError();
    requireVerifiedContact(user);
    const listingId = Number((await params).id);
    if (!Number.isInteger(listingId)) {
      return Response.json({ error: "Unknown home search." }, { status: 400 });
    }

    const outcome = await revealContact(listingId, user.id, "search");
    if (!outcome.ok) {
      const status = outcome.reason === "rate_limited" ? 429
                   : outcome.reason === "not_found" ? 404 : 409;
      return Response.json({ error: outcome.message }, { status });
    }
    return Response.json(outcome.contact, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json(
      { error: "Something went wrong." }, { status: 500 },
    );
  }
}
