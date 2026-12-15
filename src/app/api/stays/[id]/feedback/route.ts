import { after } from "next/server";
import { onStayFeedbackFlagged } from "@/lib/bot";
import { cleanNote, isMood, saveFeedback, FEEDBACK_NOTE_MAX } from "@/lib/stay-feedback";
import { requireUser, requireApprovedMember, authErrorResponse } from "@/lib/session";

/**
 * Private feedback after a stay: host or guest says how it went. Only the
 * SimbaCasa team reads it (docs/STAY_FEEDBACK.md). Answering again within
 * 7 days changes the answer.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser();
    const stayId = Number((await params).id);
    if (!Number.isInteger(stayId)) return Response.json({ error: "Not found." }, { status: 404 });

    const body = (await request.json().catch(() => null)) as { mood?: unknown; note?: unknown; concern?: unknown } | null;
    if (!body || !isMood(body.mood)) {
      return Response.json({ error: "Choose how it went." }, { status: 400 });
    }
    const note = cleanNote(body.note);
    if (note === undefined) {
      return Response.json({ error: `Keep the note under ${FEEDBACK_NOTE_MAX} characters.` }, { status: 400 });
    }

    const concern = body.concern === true;
    if (concern) {
      await requireApprovedMember();
      if (body.mood !== "not_right" || !note) {
        return Response.json({ error: "Tell us what happened." }, { status: 400 });
      }
    }
    const result = await saveFeedback(stayId, user.id, body.mood, note, new Date(), concern);
    if (!result.ok) {
      return result.reason === "not_found"
        ? Response.json({ error: "Not found." }, { status: 404 })
        : Response.json({ error: "This can't be changed any more." }, { status: 409 });
    }
    if (result.flagOpened) after(() => onStayFeedbackFlagged(result.id));
    return Response.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "Couldn't save that." }, { status: 500 });
  }
}
