import { eq } from "drizzle-orm";
import { listingPublicationEntitlements, listings, housingRequests } from "@/db/schema";
import { activePublishingGrace, activePublishingPeriod, chargingStartDay, launchPublicationSource, PublishingMembershipRequiredError } from "./publishing-rights";
import { todayInBerlin } from "./dates";
import type { Executor, PostKind } from "./post-limits";

export async function publicationEntitlement(db: Executor, userId: string, now: Date, startDay = chargingStartDay()) {
  const day = todayInBerlin(now);
  if (startDay === null || day < startDay) {
    return { source: launchPublicationSource(day), paymentId: null, subscriptionId: null };
  }
  const payment = await activePublishingPeriod(db, userId, now);
  if (payment) {
    return { source: "paid" as const, paymentId: payment.id,
      subscriptionId: payment.externalRef?.startsWith("renewal:") ? payment.externalRef.split(":")[1] : null };
  }
  const grace = await activePublishingGrace(db, userId, now);
  if (grace) return { source: "grace" as const, paymentId: null, subscriptionId: grace.subscriptionId };
  throw new PublishingMembershipRequiredError();
}

export async function recordPublication(db: Executor, data: {
  kind: PostKind; postId: number; userId: string; publishedAt: Date;
  source: "launch" | "paid" | "grace" | "legacy"; paymentId: number | null; subscriptionId: string | null;
}) {
  await db.insert(listingPublicationEntitlements).values(data);
  const post = data.kind === "offer" ? listings : housingRequests;
  await db.update(post).set({
    launchEntitled: data.source === "launch", availabilityConfirmedAt: data.publishedAt,
  }).where(eq(post.id, data.postId));
}
