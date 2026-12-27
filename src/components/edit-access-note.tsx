import { sql } from "drizzle-orm";
import Link from "next/link";
import { getDb } from "@/db";
import { postMembershipEnd } from "@/lib/listing-membership-label";
import { listingGraceExists } from "@/lib/listing-visibility-policy";
import { publicationEntitlement } from "@/lib/publication-entitlement";
import { publishingNow, PublishingMembershipRequiredError } from "@/lib/publishing-rights";
import { Notification } from "./v6/notification";

/** Says before editing, not only after saving, that this member needs a membership for bigger changes. */
export async function EditAccessNote({ userId, kind, id, active, launchEntitled }: {
  userId: string; kind: "offer" | "search"; id: number; active: boolean; launchEntitled: boolean;
}) {
  const now = publishingNow();
  try {
    await publicationEntitlement(getDb(), userId, now);
    return null;
  } catch (error) {
    if (!(error instanceof PublishingMembershipRequiredError)) throw error;
  }
  const visible = active && (launchEntitled || !(await postMembershipEnd(userId, kind, id, "en", now))?.hidden);
  if (visible && !launchEntitled) {
    const [row] = await getDb().execute<{ grace: boolean }>(sql`SELECT ${listingGraceExists(sql`${userId}`, now)} AS grace`);
    if (row?.grace) return null;
  }
  return <Notification className="mt-5" announce="off" title={visible ? "Bigger changes need a membership" : "Saving needs a membership"}
    action={<Link href="/membership" target="_blank" rel="noopener">View annual membership (opens in a new tab)</Link>}>
    {!visible ? "Your post isn’t visible right now. Saving puts it back up, which needs a paid membership."
      : launchEntitled ? "This post stays free. You only need a membership for a new city, a later end date or no end date."
      : kind === "offer" ? "You can still fix small typos and lower the price."
        : "You can still fix small typos and lower your budget."}
  </Notification>;
}
