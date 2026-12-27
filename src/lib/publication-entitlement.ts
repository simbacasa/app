import { getDb } from "@/db";
import { eq } from "drizzle-orm";
import { listingPublicationEntitlements, listings, housingRequests } from "@/db/schema";
import { activePublishingPeriod, PublishingMembershipRequiredError } from "./publishing-rights";
import { inFreeLaunch } from "./community-activation-policy";
import type { Executor, PostKind } from "./post-limits";

export async function publicationEntitlement(db: Executor, userId: string, now: Date) {
  if (inFreeLaunch(now)) {
    return { source: "launch" as const, paymentId: null, subscriptionId: null };
  }
  const payment = await activePublishingPeriod(db, userId, now);
  if (payment) {
    return { source: "paid" as const, paymentId: payment.id,
      subscriptionId: payment.externalRef?.startsWith("renewal:") ? payment.externalRef.split(":")[1] : null };
  }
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

/** Posts published during the free launch can be edited without a membership. */
export async function isLaunchEntitled(kind: PostKind, postId: number) {
  const post = kind === "offer" ? listings : housingRequests;
  const [row] = await getDb().select({ launchEntitled: post.launchEntitled }).from(post).where(eq(post.id, postId)).limit(1);
  return Boolean(row?.launchEntitled);
}
