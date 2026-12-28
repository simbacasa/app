import { after } from "next/server";
import { z } from "zod";
import { getSql } from "@/db";
import { syncListingPost } from "@/lib/bot";
import { requireHqWrite } from "@/lib/hq-session";
import { closeClaim, confirmClaim } from "@/lib/stay-claims";
import { tellAboutClaim } from "@/lib/stay-claim-news";

const problems = {
  missing: "This stay is gone. The guest may have taken it back.",
  closed: "This stay has been answered in the meantime.",
  overlap: "These dates overlap with a stay already recorded for this home.",
  "move-out": "The guest gave no move-out day. Ask them to send the stay again with both days.",
};

/** HQ decides about a stay the host didn't confirm. */
export async function POST(request: Request) {
  let admin: Awaited<ReturnType<typeof requireHqWrite>>;
  try {
    admin = await requireHqWrite(true);
  } catch {
    return new Response(null, { status: 403 });
  }
  const input = z.object({ id: z.uuid(), action: z.enum(["confirm", "close"]), reason: z.string().trim().min(1).max(500) })
    .safeParse(Object.fromEntries(await request.formData()));
  if (!input.success) return new Response("Give a reason for the decision.", { status: 400 });
  const { id, action, reason } = input.data;
  let listing: number | null = null;
  if (action === "confirm") {
    const result = await confirmClaim(id, "team");
    if (result.status !== "confirmed") return new Response(problems[result.status], { status: 409 });
    listing = result.listingId;
  } else if (!await closeClaim(id)) return new Response(problems.closed, { status: 409 });
  await getSql()`INSERT INTO hq_audit (actor_id,action,target,reason) VALUES (${admin.id},${`stay-claim-${action}`},${id},${reason})`;
  after(async () => {
    if (listing !== null) await syncListingPost(listing);
    await tellAboutClaim(id);
  });
  return new Response(null, { status: 303, headers: { Location: "/admin/operations?tab=connections" } });
}
