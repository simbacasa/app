import { requireUser, authErrorResponse } from "@/lib/session";
import { introductionsEnabled } from "@/lib/pilot-flags";
import { respondToIntroduction, shareFromInput, type IntroAction } from "@/lib/introductions";

/** Prototype (P0-H): accept (choosing what to share), decline, block, or stop requests. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!introductionsEnabled()) return Response.json({ error: "Not found." }, { status: 404 });
  try {
    const user = await requireUser();
    const id = Number((await params).id);
    const body = (await request.json().catch(() => ({}))) as { action?: string; share?: { kind?: string; url?: string } };
    let outcome;
    if (body.action === "accept") {
      const share = shareFromInput(body.share ?? {}, user);
      if ("error" in share) return Response.json({ error: share.error }, { status: 400 });
      outcome = await respondToIntroduction(id, user.id, "accept", share);
    } else if (body.action === "decline" || body.action === "block" || body.action === "pause") {
      outcome = await respondToIntroduction(id, user.id, body.action as IntroAction);
    } else {
      return Response.json({ error: "Unknown action." }, { status: 400 });
    }
    if (!outcome.ok) return Response.json({ error: outcome.message }, { status: outcome.status });
    return Response.json({ status: outcome.status });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "Couldn't save that." }, { status: 500 });
  }
}
