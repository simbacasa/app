import { memberEmailLanguage } from "./transactional-email/language";
import { publishingEmailBody, publishingEmailScenario } from "./transactional-email/publishing";
import { reconcileListingVisibility } from "./membership-visibility";
import { and, eq, or, sql } from "drizzle-orm";
import { getDb, getSql } from "@/db";
import { housingRequests, listings, membershipBilling, membershipBillingEvents, membershipBillingMail, publicationAttempts, users } from "@/db/schema";
import { isBotConfigured } from "./telegram-api";
import { sendCommunityMessage } from "./telegram-direct";
import { membershipNoticeCopy, type MembershipNotice, type NoticeDetails } from "./telegram-membership-copy";
import { withPostOwnerLock, type Executor } from "./post-limits";
import { LISTING_GRACE_DAYS } from "./listing-visibility-policy";
import { siteUrl } from "./bot";
import { todayInBerlin } from "./dates";

export type PublishingJourney = { attempt: string; kind: "offer" | "search" };
type EventDetails = NoticeDetails & { notice: MembershipNotice; journey?: PublishingJourney; decision?: MembershipNotice; restored?: { kind: "offer" | "search"; id: number }[] };

export function publishingJourney(value: unknown): PublishingJourney | undefined {
  if (!value || typeof value !== "object") return;
  const { attempt, kind } = value as Partial<PublishingJourney>;
  if ((kind === "offer" || kind === "search") && typeof attempt === "string"
    && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(attempt)) return { attempt, kind };
}

export function enqueueMembershipNotice(db: Executor, userId: string, key: string, details: EventDetails) {
  return db.insert(membershipBillingEvents).values({ userId, key: `telegram:${key}`, kind: "telegram-membership", details })
    .onConflictDoNothing();
}

export const graceDate = (end: Date) => new Date(end.getTime() + LISTING_GRACE_DAYS * 86_400_000);

export async function affectedPaidPosts(userId: string, at: Date) {
  const today = todayInBerlin(at);
  const [row] = await getSql()`
    SELECT count(*)::int AS count FROM (
      SELECT l.id FROM listings l WHERE l.host_id=${userId} AND l.status='published' AND NOT l.launch_entitled
        AND l.paused_reason IS DISTINCT FROM 'pricing_review'
        AND EXISTS (SELECT 1 FROM availability_blocks a WHERE a.listing_id=l.id AND a.end_day > ${today})
        AND EXISTS (SELECT 1 FROM listing_publication_entitlements e WHERE e.kind='offer' AND e.post_id=l.id
          AND e.user_id=l.host_id AND e.source IN ('paid','grace'))
      UNION ALL
      SELECT r.id FROM housing_requests r WHERE r.seeker_id=${userId} AND r.status='open' AND NOT r.launch_entitled
        AND r.check_out > ${today}
        AND EXISTS (SELECT 1 FROM listing_publication_entitlements e WHERE e.kind='search' AND e.post_id=r.id
          AND e.user_id=r.seeker_id AND e.source IN ('paid','grace'))
    ) affected`;
  return Number(row.count);
}

/** Freeze the message choice under the event lock before either caller sends. */
async function decide(key: string) {
  const [owner] = await getDb().select({ userId: membershipBillingEvents.userId })
    .from(membershipBillingEvents).where(eq(membershipBillingEvents.key, key));
  if (!owner) return null;
  return withPostOwnerLock(owner.userId, async tx => {
    const [event] = await tx.select().from(membershipBillingEvents).where(eq(membershipBillingEvents.key, key)).for("update");
    if (!event) return null;
    const details = event.details as EventDetails;
    if (details.decision) return { ...event, details };
    if (details.notice === "reactivated") {
      const restored = await reconcileListingVisibility(new Date(), event.userId, tx);
      if (restored.length) {
        details.decision = "restored";
        details.count = restored.length;
        details.restored = restored;
      }
    }
    const journey = details.journey;
    if (!details.decision && (details.notice === "paid" || details.notice === "reactivated") && journey) {
      const [post] = await tx.select({ id: publicationAttempts.postId }).from(publicationAttempts).where(and(
        eq(publicationAttempts.userId, event.userId), eq(publicationAttempts.kind, journey.kind),
        eq(publicationAttempts.attemptId, journey.attempt),
      ));
      if (post) {
        details.id = post.id;
        details.decision = journey.kind === "offer" ? "combinedOffer" : "combinedSearch";
        if (journey.kind === "offer") {
          const [listing] = await tx.select({ title: listings.title }).from(listings)
            .where(and(eq(listings.id, post.id), eq(listings.hostId, event.userId), eq(listings.status, "published")));
          if (listing) details.title = listing.title;
          else details.decision = details.notice;
        } else {
          const [search] = await tx.select({ id: housingRequests.id }).from(housingRequests)
            .where(and(eq(housingRequests.id, post.id), eq(housingRequests.seekerId, event.userId), eq(housingRequests.status, "open")));
          if (!search) details.decision = details.notice;
        }
      }
    }
    details.decision ??= details.notice;
    if (details.notice === "reactivated" || details.notice === "restored") {
      const [member] = await tx.select({ locale: users.websiteLanguage }).from(users).where(eq(users.id, event.userId));
      const locale = memberEmailLanguage(member?.locale);
      const copy = membershipNoticeCopy(details.decision, locale === "de", details);
      const scenario = publishingEmailScenario(details.decision);
      // The email dispatcher applies the existing staging allowlist and delivery deduplication.
      await tx.insert(membershipBillingMail).values({
        userId: event.userId, key: `mail:${event.key}`, kind: "publishing-notice", periodAt: new Date(),
        payload: { subject: copy.heading, text: `${publishingEmailBody(details.decision, locale === "de", details, details.notice === "restored")}\n\n${siteUrl(copy.path)}`,
          design: scenario ? { scenario, locale, actionUrl: siteUrl(copy.path) } : undefined },
      }).onConflictDoNothing();
    }
    await tx.update(membershipBillingEvents).set({ details }).where(eq(membershipBillingEvents.key, key));
    return { ...event, details };
  });
}

export async function dispatchMembershipNotices(userId?: string) {
  const telegram = isBotConfigured();
  try {
    const db = getDb();
    const rows = await db.select({ key: membershipBillingEvents.key }).from(membershipBillingEvents)
      .where(and(eq(membershipBillingEvents.kind, "telegram-membership"),
        userId ? eq(membershipBillingEvents.userId, userId) : undefined,
        sql`${membershipBillingEvents.createdAt} > now() - interval '7 days'`,
        or(sql`${membershipBillingEvents.details}->>'notice' IN ('reactivated', 'restored') AND ${membershipBillingEvents.details}->>'decision' IS NULL`,
          telegram ? sql`exists (select 1 from users u where u.id=${membershipBillingEvents.userId} and not u.is_banned
          and u.telegram_id is not null and u.bot_dm_status <> 'blocked')` : undefined),
        sql`not exists (select 1 from bot_notices b where b.user_id=${membershipBillingEvents.userId}
          and b.notice_key=${membershipBillingEvents.key})`))
      .orderBy(membershipBillingEvents.createdAt).limit(100);
    for (const row of rows) {
      const result = await decide(row.key);
      if (!result) continue;
      const { details } = result;
      if (details.notice === "cancelled" && details.end && await affectedPaidPosts(result.userId, new Date(details.end))) {
        details.grace = graceDate(new Date(details.end)).toISOString();
      }
      if (telegram) await sendCommunityMessage(result.userId, row.key, details.decision ?? details.notice, {
        details, firstPaidActivation: details.notice === "paid",
      });
      if (telegram && details.notice === "reactivated" && details.restored?.length) {
        const { syncListingPost, syncSearchPost } = await import("./bot");
        for (const post of details.restored) {
          if (post.kind === "offer") await syncListingPost(post.id);
          else await syncSearchPost(post.id);
        }
      }
    }
  } catch {
    console.warn("Membership restoration or notification could not be processed");
  }
}

export async function notifyNewPublication(userId: string, kind: PublishingJourney["kind"], id: number, title?: string, attempt?: string | null) {
  if (!isBotConfigured()) return;
  try {
    if (attempt) {
      await dispatchMembershipNotices(userId);
      const [combined] = await getSql()`
        select 1 from membership_billing_events
        where user_id=${userId} and kind='telegram-membership' and details->'journey'->>'attempt'=${attempt}
          and details->>'decision'=${kind === "offer" ? "combinedOffer" : "combinedSearch"}
          and details->>'id'=${String(id)} limit 1`;
      if (combined) return;
    }
    await sendCommunityMessage(userId, `published-${kind}:${id}`, kind, { details: { id, title } });
  } catch {
    console.warn("Telegram publication notification could not be dispatched");
  }
}
