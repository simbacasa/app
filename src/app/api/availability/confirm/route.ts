import { after } from "next/server";
import { syncListingPost, syncSearchPost } from "@/lib/bot";
import { notifyListingMatches, notifySearchMatches } from "@/lib/match-notifications";
import { postLimitResponse } from "@/lib/post-limits";
import { requireUser, authErrorResponse } from "@/lib/session";
import { reconfirmAvailability } from "@/lib/listing-reconfirmation";

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const data = await request.json().catch(() => null);
    if (!Number.isInteger(data?.id) || data.id < 1 || data.id > 2_147_483_647
      || (data.kind !== "offer" && data.kind !== "search")) return new Response(null, { status: 400 });
    const ok = await reconfirmAvailability(data.kind, data.id, user.id);
    if (!ok) return Response.json({ error: "This post can’t be confirmed. Check its status and dates." }, { status: 409 });
    after(() => data.kind === "offer"
      ? Promise.all([syncListingPost(data.id), notifyListingMatches(data.id)])
      : Promise.all([syncSearchPost(data.id), notifySearchMatches(data.id)]));
    return Response.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error) ?? postLimitResponse(error) ?? Response.json({ error: "Couldn’t confirm right now." }, { status: 500 });
  }
}
