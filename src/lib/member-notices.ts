import { memberEmailLanguage } from "./transactional-email/language";
import { publishingEmailBody, publishingEmailScenario } from "./transactional-email/publishing";
import { experienceNotices } from "./home-sharing-experiences";
import { experiencesEnabled } from "./pilot-flags";
import { and, eq, gt, inArray, isNotNull, isNull, lte, ne, notExists, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb, getSql } from "@/db";
import { botNotices, membershipBilling, membershipBillingMail, publishingMemberships, users } from "@/db/schema";
import { toDayNumber, todayInBerlin } from "./dates";
import { inFreeLaunch } from "./community-activation-policy";
import { siteUrl } from "./bot";
import { billingEmailConfigured } from "./billing-email";
import { membershipTestEmails, type MembershipLocale } from "./membership-contract";
import { affectedPaidPosts, graceDate } from "./telegram-membership";
import { communityMessagePayload, telegramPrefersGerman } from "./telegram-direct";
import { membershipNoticeCopy, type MembershipNotice, type NoticeDetails } from "./telegram-membership-copy";
import { feedbackRemindersDue, type FeedbackReminder } from "./stay-feedback";
import { botCall, isBlockedByUser, isBotConfigured, TelegramError } from "./telegram-api";

export const MAX_SENDS_PER_RUN = 1000;
const PAUSE_BETWEEN_SENDS_MS = 40;
const DAY_MS = 86_400_000;

/* ---------------------------------------------------------------- sending */

interface Outgoing { userId: string; telegramId: number; key: string; text?: string; link?: string; kind?: MembershipNotice; details?: NoticeDetails; locale?: MembershipLocale }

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
        ? communityMessagePayload(message.telegramId, message.kind, await telegramPrefersGerman(message.userId), message.details)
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

async function launchMessages(now: Date, limit: number): Promise<Outgoing[]> {
  const cutoff = process.env.MEMBERSHIP_LAUNCH_END;
  const start = process.env.MEMBERSHIP_LAUNCH_START;
  if (!cutoff || !start) return [];
  let days: number;
  try { days = toDayNumber(cutoff) - todayInBerlin(now); } catch { return []; }
  if (days > 7 || days < -6) return [];
  const startMoment = new Date(`${start}T12:00:00Z`);
  const publishing = inFreeLaunch(startMoment, "publishing");
  const joining = inFreeLaunch(startMoment, "joining");
  if (!publishing && !joining) return [];
  const key = `launch-transition:${cutoff}:${days > 0 ? "before" : "after"}`;
  const db = getDb();
  const rows = await db.select({
    userId: users.id, telegramId: users.telegramId, activatedAt: users.communityActivatedAt,
    invitedBy: users.invitedById, source: users.communityEntrySource, submittedAt: users.joinRequestedAt,
    waived: users.communityLaunchWaivedAt,
  }).from(users).where(and(eq(users.isBanned, false), isNotNull(users.telegramId), ne(users.botDmStatus, "blocked"),
    notYetSent(key), or(and(eq(users.memberStatus, "member"), isNotNull(users.communityActivatedAt)),
      and(eq(users.memberStatus, "pending"), or(isNotNull(users.invitedById), eq(users.communityEntrySource, "invitation"))))))
    .orderBy(users.id).limit(limit);
  return rows.flatMap(row => {
    const founder = publishing && row.activatedAt && inFreeLaunch(row.activatedAt, "publishing");
    const invited = joining && !row.activatedAt && (row.invitedBy || row.source === "invitation");
    const protectedApplication = Boolean(row.waived && row.submittedAt && inFreeLaunch(row.submittedAt, "joining"));
    const kind = founder ? (days > 0 ? "founding" : "transition") : invited
      ? (days > 0 && !row.submittedAt ? "cutoff" : days > 0 && protectedApplication ? "protected" : null) : null;
    return kind ? [{ userId: row.userId, telegramId: row.telegramId!, key, kind,
      details: { end: `${cutoff}T12:00:00Z` } }] : [];
  });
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
  const candidates = await db.select({ id: m.id, endsAt: m.endsAt, userId: users.id, telegramId: users.telegramId, locale: channel === "email" ? users.websiteLanguage : membershipBilling.locale,
  })
    .from(m).innerJoin(users, eq(users.id, m.userId))
    .leftJoin(membershipBilling, eq(membershipBilling.userId, m.userId))
    .where(and(channel === "telegram" ? reachable() : and(eq(users.memberStatus, "member"), eq(users.isBanned, false),
      inArray(sql`lower(${membershipBilling.email})`, membershipTestEmails()),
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
    out.push({ userId: row.userId, telegramId: row.telegramId ?? 0, key: `membership-${prefix}:${row.id}`, kind, locale: memberEmailLanguage(row.locale),
      details: { count, end: row.endsAt.toISOString(), grace: grace.toISOString() } });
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
  if (billingEmailConfigured() && membershipTestEmails().length) {
    const due = await membershipMessages(now, MAX_SENDS_PER_RUN, "email");
    if (due.length) {
      await getDb().insert(membershipBillingMail).values(due.map(message => {
        const copy = membershipNoticeCopy(message.kind!, message.locale === "de", message.details);
        const scenario = publishingEmailScenario(message.kind!);
        return { userId: message.userId, key: message.key, kind: "publishing-notice" as const, periodAt: now,
          payload: { subject: copy.heading, text: `${publishingEmailBody(message.kind!, message.locale === "de", message.details)}\n\n${siteUrl(copy.path)}`,
            design: scenario ? { scenario, locale: message.locale === "de" ? "de" as const : "en" as const, actionUrl: siteUrl(copy.path) } : undefined } };
      })).onConflictDoNothing();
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
  if (experiencesEnabled()) {
    for (const row of await experienceNotices(todayInBerlin(now), MAX_SENDS_PER_RUN)) {
      due.push({
        userId: row.user_id, telegramId: Number(row.telegram_id), key: `experience:${row.id}:${row.kind}`,
        text: [row.as_host ? "How was sharing your home?" : "How was your stay?",
          "Every shared home has a little story. We'd love to hear yours."].join("\n\n"),
        link: siteUrl(`/experiences/${row.id}`),
      });
    }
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
