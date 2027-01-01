import { and, eq, sql } from "drizzle-orm";
import { housingRequests, listings, reports } from "@/db/schema";
import { formatAdvertisedPrice } from "./accommodation-cost";
import { datesToAgree, datesToAgreeCopy, formatOpenEnded } from "./open-ended-availability";
import { formatRange } from "./dates";
import { getListing } from "./listings";
import { SuspendedPostError } from "./post-moderation-policy";
import { withPostOwnerLock, type PostKind, type Tx } from "./post-limits";
import { formatRate } from "./pricing";
import { getRequest } from "./requests";

const DESCRIPTION_MAX = 1000;
const shorten = (text: string | null) => text && text.length > DESCRIPTION_MAX ? `${text.slice(0, DESCRIPTION_MAX)}…` : text;

async function postCopy(tx: Tx, kind: PostKind, id: number) {
  if (kind === "offer") {
    const post = await getListing(id, tx);
    return post && [post.title, `${post.city}, ${post.country}`,
      datesToAgree(post) ? datesToAgreeCopy.en : post.openEndedStartDay !== null ? formatOpenEnded(post.openEndedStartDay) : post.blocks.map(block => formatRange(block.startDay, block.endDay)).join(", "),
      post.swapOnly ? formatAdvertisedPrice(post, post.currency) : formatRate(post.pricePerNightCents, "night", post.currency), shorten(post.description)];
  }
  const post = await getRequest(id, tx);
  return post && [`Home search in ${post.city}, ${post.country}`,
    post.checkOut === null ? formatOpenEnded(post.checkIn) : formatRange(post.checkIn, post.checkOut), shorten(post.note)];
}

/**
 * An owner deletes their own post. A post HQ has hidden stays until HQ has decided. If the team still
 * has an open report about the post, the report keeps a short copy of it (Boris, 27 Dec 2026).
 */
export async function deleteOwnPost(kind: PostKind, id: number, ownerId: string): Promise<boolean> {
  const table = kind === "offer" ? listings : housingRequests;
  const owner = kind === "offer" ? listings.hostId : housingRequests.seekerId;
  return withPostOwnerLock(ownerId, async tx => {
    const [post] = await tx.select({ status: table.status }).from(table).where(and(eq(table.id, id), eq(owner, ownerId))).for("update");
    if (!post) return false;
    if (post.status === "hidden") throw new SuspendedPostError();
    const open = and(eq(kind === "offer" ? reports.listingId : reports.requestId, id), eq(reports.status, "open"));
    const [reported] = await tx.select({ id: reports.id }).from(reports).where(open).limit(1);
    if (reported) {
      const copy = await postCopy(tx, kind, id);
      const kept = ["The owner deleted this post. It said:", ...copy ?? []].filter(Boolean).join("\n");
      await tx.update(reports).set({ reason: sql`concat_ws(E'\n\n', nullif(${reports.reason}, ''), ${kept}::text)` }).where(open);
    }
    await tx.delete(table).where(eq(table.id, id));
    return true;
  });
}
