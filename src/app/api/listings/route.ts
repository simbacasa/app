import { after } from "next/server";
import { listingSchema } from "@/lib/validation";
import { syncListingPost } from "@/lib/bot";
import { saveListing, activeListingCount, MAX_ACTIVE_LISTINGS, TOO_MANY_LISTINGS } from "@/lib/listings";
import { LISTING_DATE_LIMIT_MESSAGE, validNewListingDates } from "@/lib/listing-rules";
import { publishingNow, publishingRightsResponse } from "@/lib/publishing-rights";
import { publishWithinLimit, postLimitResponse } from "@/lib/post-limits";
import { geocodeAddress } from "@/lib/geo";
import { requirePublisher, authErrorResponse } from "@/lib/session";

export async function POST(request: Request) {
  try {
    const user = await requirePublisher();
    // Early answer before geocoding; the binding check is in the transaction below.
    if (await activeListingCount(user.id) >= MAX_ACTIVE_LISTINGS) {
      return Response.json({ error: TOO_MANY_LISTINGS }, { status: 409 });
    }

    const parsed = listingSchema.safeParse(await request.json());
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0]?.message ?? "Check the form and try again." },
        { status: 400 },
      );
    }

    if (parsed.data.blocks.length !== 1) {
      return Response.json({ error: "Choose one date range per post. Create a new post for other dates." }, { status: 400 });
    }

    if (!validNewListingDates(parsed.data.blocks[0], publishingNow())) {
      return Response.json({ error: LISTING_DATE_LIMIT_MESSAGE }, { status: 400 });
    }

    // Geocoded once, here — never on page view. Anywhere in the world.
    const geo = await geocodeAddress(parsed.data.address);
    if (!geo.ok) {
      return Response.json({ error: geo.message }, { status: 400 });
    }

    const id = await publishWithinLimit("offer", user.id, {},
      (tx) => saveListing({ ...parsed.data, flexibleDays: [] }, geo.result, user.id, undefined, tx));
    after(() => syncListingPost(id));
    return Response.json({ id });
  } catch (error) {
    return authErrorResponse(error) ?? postLimitResponse(error) ?? publishingRightsResponse(error) ?? Response.json(
      { error: "Couldn't save that." }, { status: 500 },
    );
  }
}
