import { after } from "next/server";
import { syncSearchPost } from "@/lib/bot";
import { requestSchema } from "@/lib/validation";
import { saveRequest } from "@/lib/requests";
import { publishingRightsResponse } from "@/lib/publishing-rights";
import { publishWithinLimit, postLimitResponse } from "@/lib/post-limits";
import { SwapListingError } from "@/lib/swap";
import { requirePublisher, authErrorResponse } from "@/lib/session";

export async function POST(request: Request) {
  try {
    // Requests are posted by the person looking, never on someone's behalf:
    // whoever needs the place joins and posts it themselves.
    const user = await requirePublisher();

    const parsed = requestSchema.safeParse(await request.json());
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0]?.message ?? "Check the form and try again." },
        { status: 400 },
      );
    }

    const id = await publishWithinLimit("search", user.id, {},
      (tx) => saveRequest(parsed.data, user.id, tx));
    after(() => syncSearchPost(id));
    return Response.json({ id });
  } catch (error) {
    if (error instanceof SwapListingError) return Response.json({ error: error.message }, { status: 400 });
    return authErrorResponse(error) ?? postLimitResponse(error) ?? publishingRightsResponse(error) ?? Response.json(
      { error: "Couldn't save that." }, { status: 500 },
    );
  }
}
