import { publishingEmailPayload } from "./transactional-email/publishing";
import { experienceNotices, reviewWindowDays } from "./home-sharing-experiences";
import { and, eq, gt, inArray, isNotNull, isNull, lte, ne, notExists, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb, getSql } from "@/db";
import { botNotices, membershipBilling, membershipBillingMail, publishingMemberships, users } from "@/db/schema";
import { formatDay, toDayNumber, todayInBerlin } from "./dates";
import { inFreeLaunch } from "./community-activation-policy";
import { siteUrl } from "./bot";
import { billingEmailConfigured, billingRecipientCondition, billingRecipientsExist } from "./billing-email";
import { affectedPaidPosts, graceDate } from "./telegram-membership";
import { englishCommunityMessage } from "./telegram-direct";
import { type MembershipNotice, type NoticeDetails } from "./telegram-membership-copy";
import { feedbackRemindersDue, type FeedbackReminder } from "./stay-feedback";
import { botCall, isBlockedByUser, isBotConfigured, TelegramError } from "./telegram-api";

export const MAX_SENDS_PER_RUN = 1000;
const PAUSE_BETWEEN_SENDS_MS = 40;
const DAY_MS = 86_400_000;

/* ---------------------------------------------------------------- sending */

interface Outgoing { userId: string; telegramId: number; key: string; text?: string; link?: string; kind?: MembershipNotice; details?: NoticeDetails }

type SendResult = "sent" | "blocked" | "retry" | "skipped";

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function sendOnce(message: Outgoing, now: Date): Promise<SendResult> {
  const db = getDb();
  const claimed = await db.insert(botNotices)
    .values({ userId: message.userId, noticeKey: message.key, outcome: "sending", createdAt: now })
    .onConflictDoNothing().returning({ userId: botNotices.userId });
  if (claimed.length === 0) return "skipped"; // already sent (or being sent by another run)

  const forget = () => db.delete(botNotices)
    .where(and(eq(botNotices.userId, message.userId), eq(botNotices.noticeKey, message.key)));
  const record = (outcome: "sent" | "blocked") => db.update(botNotices).set({ outcome })
    .where(and(eq(botNotices.userId, message.userId), eq(botNotices.noticeKey, message.key)));

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await botCall("sendMessage", message.kind
        ? englishCommunityMessage(message.telegramId, message.kind, message.details)
        : { chat_id: message.telegramId, text: message.text, parse_mode: "HTML",
          link_preview_options: { is_disabled: true },
          ...(message.link ? { reply_markup: { inline_keyboard: [[{ text: "Share your experience ›", url: message.link }]] } } : {}),
        });
      await record("sent");
      await db.update(users).set({ botDmStatus: "ok" }).where(eq(users.id, message.userId));
      return "sent";
    } catch (error) {
      if (isBlockedByUser(error)) {
        await record("blocked");
        await db.update(users).set({ botDmStatus: "blocked" }).where(eq(users.id, message.userId));
        return "blocked";
      }
      // Too many requests: wait as told, once, if it's short.
      if (attempt === 0 && error instanceof TelegramError && error.code === 429
        && (error.retryAfter ?? 60) <= 30) {
        await pause((error.retryAfter ?? 1) * 1000);
        continue;
      }
      console.warn(`Bot: couldn't send ${message.key}:`, error instanceof Error ? error.message : error);
      if (error instanceof TelegramError && error.code === 429) {
        await forget();
        return "retry";
      }
      return "skipped"; // Telegram may already have accepted the send.
    }
  }
  await forget();
  return "retry";
}

/** Who may get a bot message: approved, not banned, with Telegram, not blocking the bot. */
const reachable = () => and(
  eq(users.memberStatus, "member"), eq(users.isBanned, false),
  isNotNull(users.telegramId), ne(users.botDmStatus, "blocked"),
);

const notYetSent = (key: ReturnType<typeof sql> | string) => notExists(
  getDb().select({ one: sql`1` }).from(botNotices)
    .where(and(eq(botNotices.userId, users.id), eq(botNotices.noticeKey, key))),
);

/** Before and on the day the free launch ends. Not for members who already pay, and by email when Telegram can't reach them. */
async function launchMessages(now: Date, limit: number, channel: "telegram" | "email" = "telegram"): Promise<(Outgoing & { recipient: string | null })[]> {
  const cutoff = process.env.CHARGING_STARTS?.trim();
  if (!cutoff) return [];
  let start: number;
  try { start = toDayNumber(cutoff); } catch { return []; }
  const days = start - todayInBerlin(now);
  if (days > 7 || days < -6) return [];
  const key = `launch-transition:${cutoff}:${days > 0 ? "before" : "after"}`;
  const db = getDb();
  const m = publishingMemberships;
  const paidFrom = days > 0 ? new Date(`${cutoff}T12:00:00Z`) : now;
  const offTelegram = isBotConfigured() ? or(isNull(users.telegramId), eq(users.botDmStatus, "blocked")) : undefined;
  const rows = await db.select({
    userId: users.id, telegramId: users.telegramId, activatedAt: users.communityActivatedAt, email: users.accountEmail,
  }).from(users).where(and(isNotNull(users.communityActivatedAt),
    notExists(db.select({ one: sql`1` }).from(m).where(and(eq(m.userId, users.id), lte(m.startsAt, now), gt(m.endsAt, paidFrom)))),
    notExists(db.select({ one: sql`1` }).from(membershipBillingMail).where(eq(membershipBillingMail.key, sql`${`${key}:`} || ${users.id}`))),
    channel === "telegram" ? and(reachable(), notYetSent(key))
      : and(eq(users.memberStatus, "member"), eq(users.isBanned, false), isNotNull(users.accountEmailVerifiedAt),
        billingRecipientCondition(sql`lower(${users.accountEmail})`), offTelegram,
        notExists(db.select({ one: sql`1` }).from(botNotices).where(and(eq(botNotices.userId, users.id),
          eq(botNotices.noticeKey, key), ne(botNotices.outcome, "blocked")))))))
    .orderBy(users.id).limit(limit);
  return rows.flatMap(row => row.activatedAt && inFreeLaunch(row.activatedAt)
    ? [{ userId: row.userId, telegramId: row.telegramId ?? 0, recipient: row.email, key, kind: days > 0 ? "founding" as const : "transition" as const,
      details: { end: `${cutoff}T12:00:00Z` } }] : []);
}

/** Only warn about still-active paid listings with a real end to access. */
async function membershipMessages(now: Date, limit: number, channel: "telegram" | "email" = "telegram"): Promise<Outgoing[]> {
  const db = getDb();
  const m = publishingMemberships;
  const next = alias(m, "next_membership");
  const endKey = sql`'membership-ending:' || ${m.id}`;
  const expiredKey = sql`'membership-ended:' || ${m.id}`;
  const reminderKey = sql`'membership-grace-reminder:' || ${m.id}`;
  const graceReminderCutoff = new Date(now.getTime() - 4 * DAY_MS);
  const noEmailQueued = (key: ReturnType<typeof sql>) => notExists(
    db.select({ one: sql`1` }).from(membershipBillingMail).where(eq(membershipBillingMail.key, key)),
  );
  const noTelegramDelivery = (key: ReturnType<typeof sql>) => notExists(
    db.select({ one: sql`1` }).from(botNotices).where(and(eq(botNotices.userId, users.id),
      eq(botNotices.noticeKey, key), ne(botNotices.outcome, "blocked"))),
  );
  // A queued email owns this notice. A rejected/blocked Telegram attempt can fall back to email.
  const unsent = (key: ReturnType<typeof sql>) => and(noEmailQueued(key),
    channel === "telegram" ? notYetSent(key) : noTelegramDelivery(key));
  const stillActionable = new Date(now.getTime() - 6 * DAY_MS);
  const missedAdvanceAndExpiry = and(unsent(endKey), unsent(expiredKey));
  const hiddenKey = sql`'membership-posts-hidden:' || ${m.id}`;
  const candidates = await db.select({ id: m.id, endsAt: m.endsAt, userId: users.id, telegramId: users.telegramId,
    failedInvoiceId: membershipBilling.failedInvoiceId,
  })
    .from(m).innerJoin(users, eq(users.id, m.userId))
    .leftJoin(membershipBilling, eq(membershipBilling.userId, m.userId))
    .where(and(channel === "telegram" ? reachable() : and(eq(users.memberStatus, "member"), eq(users.isBanned, false),
      billingRecipientCondition(sql`lower(${membershipBilling.email})`),
      isBotConfigured() ? or(isNull(users.telegramId), eq(users.botDmStatus, "blocked")) : undefined),
      eq(m.source, "payment"), gt(m.endsAt, new Date(now.getTime() - 14 * DAY_MS)),
      lte(m.endsAt, new Date(now.getTime() + 7 * DAY_MS)),
      notExists(db.select({ one: sql`1` }).from(next).where(and(eq(next.userId, m.userId), gt(next.endsAt, m.endsAt)))),
      or(and(gt(m.endsAt, now), unsent(endKey), or(sql`${membershipBilling.subscriptionId} is null`,
        isNotNull(membershipBilling.cancelAt), eq(membershipBilling.status, "canceled"))),
      and(lte(m.endsAt, now), lte(m.endsAt, graceReminderCutoff), gt(m.endsAt, stillActionable), missedAdvanceAndExpiry, unsent(reminderKey)),
      and(lte(m.endsAt, new Date(now.getTime() - 7 * DAY_MS)), unsent(hiddenKey)))))
    .orderBy(m.endsAt).limit(limit);
  const out: Outgoing[] = [];
  for (const row of candidates) {
    const grace = graceDate(row.endsAt);
    const kind = row.endsAt > now ? "ending" : grace <= now ? "hidden" : "graceReminder";
    const unpaid = row.failedInvoiceId !== null;
    // The payment reminder email goes out the same day and already says the posts are offline.
    if (channel === "email" && kind === "hidden" && unpaid) continue;
    let count: number;
    if (kind === "hidden") {
      const [result] = await getSql()`select count(*)::int as count from (
        select id from listings where host_id=${row.userId} and not launch_entitled and paused_reason='membership_expiry'
          and status='paused' and updated_at >= ${grace.getTime()}
        union all select id from housing_requests where seeker_id=${row.userId} and not launch_entitled
          and paused_reason='membership_expiry' and status='paused' and updated_at >= ${grace.getTime()}
      ) hidden`;
      count = Number(result.count);
    } else {
      count = await affectedPaidPosts(row.userId, row.endsAt > now ? row.endsAt : now);
    }
    if (!count) continue;
    const prefix = kind === "hidden" ? "posts-hidden" : kind === "graceReminder" ? "grace-reminder" : "ending";
    out.push({ userId: row.userId, telegramId: row.telegramId ?? 0, key: `membership-${prefix}:${row.id}`, kind,
      details: { count, unpaid, end: row.endsAt.toISOString(), grace: grace.toISOString() } });
  }
  return out;
}

/** "How did the stay go?", once per person and stay. */
async function stayFeedbackMessages(now: Date, limit: number): Promise<Outgoing[]> {
  const due = await feedbackRemindersDue(todayInBerlin(now));
  if (due.length === 0) return [];
  const keyOf = (r: FeedbackReminder) => `stay-feedback:${r.stayId}`;
  const db = getDb();
  const people = await db.select({ id: users.id, telegramId: users.telegramId }).from(users)
    .where(and(reachable(), sql`${users.id} IN (${sql.join(due.map((r) => sql`${r.userId}`), sql`, `)})`));
  const telegramOf = new Map(people.map((p) => [p.id, p.telegramId!]));
  const sent = await db.select({ userId: botNotices.userId, key: botNotices.noticeKey }).from(botNotices)
    .where(sql`(${botNotices.userId}, ${botNotices.noticeKey}) IN (${sql.join(
      due.map((r) => sql`(${r.userId}, ${keyOf(r)})`), sql`, `)})`);
  const done = new Set(sent.map((s) => `${s.userId} ${s.key}`));
  return due
    .filter((r) => telegramOf.has(r.userId) && !done.has(`${r.userId} ${keyOf(r)}`))
    .slice(0, limit)
    .map((r) => ({ userId: r.userId, telegramId: telegramOf.get(r.userId)!, key: keyOf(r), kind: "feedback", details: { id: r.stayId } }));
}

export interface NoticeRun { sent: number; blocked: number; retry: number }

async function queuePublishingEmails(now: Date) {
  if (billingEmailConfigured() && billingRecipientsExist()) {
    const due = await membershipMessages(now, MAX_SENDS_PER_RUN, "email");
    if (due.length) {
      await getDb().insert(membershipBillingMail).values(due.map(message => ({
        userId: message.userId, key: message.key, kind: "publishing-notice" as const, periodAt: now,
        payload: publishingEmailPayload(message.kind!, message.details, siteUrl),
      }))).onConflictDoNothing();
    }
    const launch = await launchMessages(now, MAX_SENDS_PER_RUN, "email");
    if (launch.length) {
      await getDb().insert(membershipBillingMail).values(launch.map(message => ({
        userId: message.userId, key: `${message.key}:${message.userId}`, kind: "publishing-notice" as const,
        periodAt: message.kind === "founding" ? new Date(message.details!.end!) : now,
        payload: { ...publishingEmailPayload(message.kind!, message.details, siteUrl), recipient: message.recipient! },
      }))).onConflictDoNothing();
    }
  }
}

/** Daily (cron): send whatever paid-publishing and stay-feedback messages are due. */
export async function sendMemberNotices(now: Date = new Date()): Promise<NoticeRun> {
  const run: NoticeRun = { sent: 0, blocked: 0, retry: 0 };
  if (!isBotConfigured()) {
    await queuePublishingEmails(now);
    return run;
  }

  // Stay feedback doesn't depend on paid publishing: it goes out either way.
  const due = await stayFeedbackMessages(now, MAX_SENDS_PER_RUN);
  for (const row of await experienceNotices(todayInBerlin(now), MAX_SENDS_PER_RUN)) {
    due.push({
      userId: row.user_id, telegramId: Number(row.telegram_id), key: `experience:${row.id}:${row.kind}`,
      text: (row.kind === "reminder" ? [
        row.as_host ? "Still have a story to tell about sharing your home?" : "Still have a story to tell about your stay?",
        `You can write your review until ${formatDay(row.end_day + reviewWindowDays - 1)}. A few words are enough.`,
      ] : [
        row.as_host ? "How was sharing your home?" : "How was your stay?",
        "Every shared home has a little story. We'd love to hear yours.",
      ]).join("\n\n"),
      link: siteUrl(`/experiences/${row.id}`),
    });
  }
  due.push(...await launchMessages(now, MAX_SENDS_PER_RUN));
  due.push(...await membershipMessages(now, MAX_SENDS_PER_RUN));
  for (const message of due.slice(0, MAX_SENDS_PER_RUN)) {
    const result = await sendOnce(message, now);
    if (result !== "skipped") run[result]++;
    if (result === "sent") await pause(PAUSE_BETWEEN_SENDS_MS);
  }
  await queuePublishingEmails(now);
  return run;
}
