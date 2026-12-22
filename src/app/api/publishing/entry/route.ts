import { notificationConnection } from "@/lib/bot-messages";
import { searchAlertOptions } from "@/lib/search-alert-settings";
import { searchPostHref } from "@/lib/post-prefill";
import { authErrorResponse, requirePublisher } from "@/lib/session";
import { publishingEntry } from "@/lib/publishing-entry";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const kind = query.get("kind");
  if (kind !== "offer" && kind !== "search") return new Response(null, { status: 400 });
  const headers = { "Cache-Control": "private, no-store" };
  if (kind === "search" && query.get("section") === "search-alert-status") {
    try {
      return Response.json({ telegram: searchAlertOptions(await requirePublisher())?.telegram ?? false }, { headers });
    } catch (error) {
      return authErrorResponse(error) ?? Response.json({ telegram: false }, { status: 500, headers });
    }
  }
  if (kind === "search" && query.get("section") === "notifications") {
    try {
      const user = await requirePublisher();
      return Response.json(await notificationConnection(user, searchPostHref(query)), { headers });
    } catch (error) {
      return authErrorResponse(error) ?? Response.json({ error: "Couldn’t load notification settings." }, { status: 500, headers });
    }
  }
  return Response.json(await publishingEntry(kind, query, query.get("intent") === "publish"), { headers });
}
