import { notifyNewPublication } from "@/lib/telegram-membership";
import { getDb } from "@/db";
import { after } from "next/server";
import { syncSearchPost } from "@/lib/bot";
import { requestSchema } from "@/lib/validation";
import { saveRequest } from "@/lib/requests";
import { publishingRightsResponse } from "@/lib/publishing-rights";
import { findPublicationAttempt, publicationAttempt, publishOnce, postLimitResponse } from "@/lib/post-limits";
import { SwapListingError } from "@/lib/swap";
import { requirePublisher, authErrorResponse } from "@/lib/session";

export async function POST(request: Request) {
  try {
    // Requests are posted by the person looking, never on someone's behalf:
    // whoever needs the place joins and posts it themselves.
    const user = await requirePublisher();
    const attempt = publicationAttempt(request);
    if (attempt) {
      const existing = await findPublicationAttempt(getDb(), "search", user.id, attempt);
      if (existing !== undefined) return Response.json({ id: existing, created: false });
    }

    const parsed = requestSchema.safeParse(await request.json());
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0]?.message ?? "Check the form and try again." },
        { status: 400 },
      );
    }

    const { id, created } = await publishOnce("search", user.id, attempt,
      (tx) => saveRequest(parsed.data, user.id, tx));
    if (created) after(() => Promise.all([syncSearchPost(id), notifyNewPublication(user.id, "search", id, undefined, attempt)]));
    return Response.json({ id, created });
  } catch (error) {
    if (error instanceof SwapListingError) return Response.json({ error: error.message }, { status: 400 });
    return authErrorResponse(error) ?? postLimitResponse(error) ?? publishingRightsResponse(error) ?? Response.json(
      { error: "Couldn't save that." }, { status: 500 },
    );
  }
}
