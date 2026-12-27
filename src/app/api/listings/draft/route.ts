import { beginPublishingExtraction, extractionFingerprint, finishPublishingExtraction } from "@/lib/publishing-extraction-limit";
import Anthropic from "@anthropic-ai/sdk";
import { draftFromPost, searchDraftFromPost, redactListingContactDetails, isAiConfigured, MAX_POST_CHARS } from "@/lib/listing-draft";
import { requireApprovedMember, requireOnboarding, authErrorResponse } from "@/lib/session";
import { reportError } from "@/lib/report-error";

const privateDraftHeaders = { "Cache-Control": "private, no-store" };

/** Create with AI: read a pasted Telegram post into the listing form's fields. */
export async function POST(request: Request) {
  try {
    const publisher = await requireApprovedMember();
    requireOnboarding(publisher);
    if (!isAiConfigured()) {
      return Response.json({ error: "Create with AI isn't set up yet." }, { status: 503 });
    }
    const reader = request.body?.getReader();
    if (!reader) return Response.json({ error: "Paste your post." }, { status: 400 });
    const decoder = new TextDecoder();
    let bytes = 0;
    let input = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_POST_CHARS * 6 + 512) {
        await reader.cancel();
        return Response.json({ error: "That post is too long." }, { status: 413 });
      }
      input += decoder.decode(value, { stream: true });
    }
    let body: unknown;
    try {
      body = JSON.parse(input + decoder.decode());
    } catch {
      return Response.json({ error: "Couldn't read that request." }, { status: 400 });
    }
    if (!body || typeof body !== "object") {
      return Response.json({ error: "Couldn't read that request." }, { status: 400 });
    }
    const { post, kind = "offer" } = body as { post?: unknown; kind?: unknown };
    if (kind !== "offer" && kind !== "search") {
      return Response.json({ error: "Choose an offer or a search." }, { status: 400 });
    }
    if (typeof post !== "string" || post.trim().length < 20) {
      return Response.json({ error: "Paste your whole post." }, { status: 400 });
    }
    if (post.length > MAX_POST_CHARS) {
      return Response.json({ error: `Keep it under ${MAX_POST_CHARS} characters.` }, { status: 400 });
    }

    const text = post.trim();
    const attempt = await beginPublishingExtraction(
      publisher.id, extractionFingerprint(kind, redactListingContactDetails(text)),
    );
    if (attempt.state === "cached") return Response.json({ draft: attempt.draft }, { headers: privateDraftHeaders });
    if (attempt.state === "limited") {
      return Response.json({ error: "Please wait before trying again, or continue entering the details yourself." }, { status: 429 });
    }
    if (attempt.state === "limited-today") {
      return Response.json({ error: "That’s all the texts we can read for you today. You can fill in the details yourself or come back tomorrow." }, { status: 429 });
    }
    if (attempt.state === "limited-this-month") {
      return Response.json({ error: "Our text reader is taking a break until next month. You can fill in the details yourself." }, { status: 429 });
    }
    let draft: Awaited<ReturnType<typeof draftFromPost | typeof searchDraftFromPost>> = null;
    try {
      draft = await (kind === "offer" ? draftFromPost(text) : searchDraftFromPost(text));
    } finally {
      await finishPublishingExtraction(attempt.id, draft);
    }
    if (!draft) {
      return Response.json({ error: "Couldn't read that post. Fill in the form instead." }, { status: 422 });
    }
    return Response.json({ draft }, { headers: privateDraftHeaders });
  } catch (error) {
    const auth = authErrorResponse(error, false);
    if (auth) return auth;
    // Without the error itself, which can hold the member's text.
    reportError(null, "Create with AI");
    if (error instanceof Anthropic.AuthenticationError) {
      console.error("Listing extraction authentication failed");
      return Response.json({ error: "AI drafting is unavailable right now. You can fill in the details yourself." }, { status: 503 });
    }
    if (error instanceof Anthropic.RateLimitError || error instanceof Anthropic.InternalServerError) {
      return Response.json({ error: "Busy right now. Try again in a minute." }, { status: 503 });
    }
    console.error("Listing extraction failed", error instanceof Error ? error.name : "UnknownError");
    return Response.json({ error: "Couldn't read that post just now." }, { status: 500 });
  }
}
