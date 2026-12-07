import { requireUser, requireVerifiedContact, authErrorResponse } from "@/lib/session";
import { introductionsEnabled } from "@/lib/pilot-flags";
import { requestIntroduction, shareFromInput } from "@/lib/introductions";

/** Prototype (P0-H): ask the owner of a place for an introduction. */
export async function POST(request: Request) {
  if (!introductionsEnabled()) return Response.json({ error: "Not found." }, { status: 404 });
  try {
    const user = await requireUser();
    requireVerifiedContact(user);
    const body = (await request.json().catch(() => ({}))) as { listingId?: number; share?: { kind?: string; url?: string } };
    if (!Number.isInteger(body.listingId)) return Response.json({ error: "Which place?" }, { status: 400 });
    const share = shareFromInput(body.share ?? {}, user);
    if ("error" in share) return Response.json({ error: share.error }, { status: 400 });
    const outcome = await requestIntroduction(user.id, body.listingId!, share);
    if (!outcome.ok) return Response.json({ error: outcome.message }, { status: outcome.status });
    return Response.json({ id: outcome.id, delivered: outcome.delivered });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "Couldn't send that." }, { status: 500 });
  }
}

/** Stop (or allow again) all introduction requests to me. */
export async function PUT(request: Request) {
  if (!introductionsEnabled()) return Response.json({ error: "Not found." }, { status: 404 });
  try {
    const user = await requireUser();
    const { paused } = (await request.json().catch(() => ({}))) as { paused?: boolean };
    const { getDb } = await import("@/db");
    const { users } = await import("@/db/schema");
    const { eq } = await import("drizzle-orm");
    await getDb().update(users).set({ introRequestsPaused: Boolean(paused) }).where(eq(users.id, user.id));
    return Response.json({ paused: Boolean(paused) });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "Couldn't save that." }, { status: 500 });
  }
}
