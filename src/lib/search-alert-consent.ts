import { createHmac, timingSafeEqual } from "node:crypto";
import { and, eq, ne } from "drizzle-orm";
import { housingRequests, matchNotificationDeliveries, searchAlertConsents } from "@/db/schema";
import { getDb } from "@/db";
import { requireEnv } from "./env";
import { siteUrl } from "./message-links";
import { withPostOwnerLock, type Executor } from "./post-limits";
import { SEARCH_ALERT_CONSENT, type MatchNotificationMode, type MatchNotificationSelection } from "./match-notification-preference";

/** Keep what a member chose, when, and the text they saw. The live setting on the search is overwritten; this isn't. */
export async function recordSearchAlertChoice(db: Executor, choice: {
  memberId: string; requestId: number; mode: MatchNotificationMode; transport: MatchNotificationSelection | null;
  source: "settings" | "stop_link";
}) {
  await db.insert(searchAlertConsents).values({ ...choice, wording: choice.mode === "off" ? null : SEARCH_ALERT_CONSENT });
}

const signature = (deliveryId: number) =>
  createHmac("sha256", requireEnv("BETTER_AUTH_SECRET")).update(`search-alert-stop:${deliveryId}`).digest("base64url");

/** The link names the alert it came with, not the member, and is signed so it can't be guessed. */
export function searchAlertStopUrl(deliveryId: number) {
  return siteUrl(`/search-alerts/stop?token=${deliveryId}.${signature(deliveryId)}`);
}

function deliveryFrom(token: unknown): number | null {
  const [, id, given] = typeof token === "string" ? /^([1-9]\d{0,9})\.([\w-]{43})$/.exec(token) ?? [] : [];
  if (!id || Number(id) > 2_147_483_647) return null;
  return timingSafeEqual(Buffer.from(given), Buffer.from(signature(Number(id)))) ? Number(id) : null;
}

export const validSearchAlertStopToken = (token: unknown) => deliveryFrom(token) !== null;

/** Turn off every alert of the member who received this one. No sign-in needed. */
export async function stopSearchAlerts(token: unknown): Promise<boolean> {
  const deliveryId = deliveryFrom(token);
  if (deliveryId === null) return false;
  const [delivery] = await getDb().select({ memberId: matchNotificationDeliveries.memberId }).from(matchNotificationDeliveries)
    .where(eq(matchNotificationDeliveries.id, deliveryId));
  if (!delivery) return false;
  const { memberId } = delivery;
  await withPostOwnerLock(memberId, async tx => {
    const stopped = await tx.update(housingRequests)
      .set({ matchNotificationMode: "off", matchNotificationTransport: null, matchNotificationSince: null })
      .where(and(eq(housingRequests.seekerId, memberId), ne(housingRequests.matchNotificationMode, "off")))
      .returning({ id: housingRequests.id });
    for (const { id } of stopped) await recordSearchAlertChoice(tx, { memberId, requestId: id, mode: "off", transport: null, source: "stop_link" });
  });
  return true;
}
