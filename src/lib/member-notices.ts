import { experienceNotices } from "./home-sharing-experiences";
import { experiencesEnabled } from "./pilot-flags";
import { CONFIRMATION_DAYS, CONFIRMATION_GRACE_DAYS, confirmationNoticeKey, dueConfirmationNotices, firstConfirmationSentAt, remainingConfirmationDates } from "./listing-reconfirmation";
/**
 * Bot messages about paid publishing, sent by the daily cron
 * (src/app/api/cron/daily/route.ts). Rules: src/lib/publishing-rights.ts.
 *
 * Before charging starts (CHARGING_STARTS), to every approved member who
 * won't already have a membership on that day:
 *  - the announcement, once, as soon as a date more than a week away is set;
 *  - a reminder, once, in the last week before it.
 * Changing the date sends both again, for the new date.
 *
 * Around a membership's end, to its holder (only when charging applies by
 * then, and only if they haven't already got a later membership):
 *  - "ending soon", once, in the last two weeks;
 *  - "ended", once, within a week after it ended.
 *
 * After a stay with a member guest (src/lib/stay-feedback.ts), to host and
 * guest who haven't answered yet, whether or not charging is set:
 *  - one private "how did the stay go?" reminder, the day after it ended
 *    (or within the week after, if a run was missed).
 *
 * Every message goes out at most once per person: a row in bot_notices is
 * claimed before sending. People who blocked the bot are skipped and marked,
 * and a send Telegram didn't answer is retried the next day (a repeat DM is
 * better than a missed one). Without TELEGRAM_BOT_TOKEN nothing is sent and
 * nothing is recorded, so the messages go out once the bot exists.
 */
import { and, eq, gt, isNotNull, lte, ne, notExists, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import { botNotices, publishingMemberships, users } from "@/db/schema";
import { formatDay, formatRange, fromDayNumber, todayInBerlin } from "./dates";
import { chargingHasStarted, chargingStartDay } from "./publishing-rights";
import { escapeHtml, siteUrl } from "./bot";
import { feedbackRemindersDue, type FeedbackReminder } from "./stay-feedback";
import { botCall, isBlockedByUser, isBotConfigured, TelegramError } from "./telegram-api";

/** The reminder goes out this many days before charging starts (11 Jan → 4 Jan). */
export const REMINDER_DAYS_BEFORE = 7;
/** "Your membership ends soon" goes out this many days before it ends. */
export const ENDING_DAYS_BEFORE = 14;
/** "Your membership ended" is only sent this long after the end, never later. */
const ENDED_WINDOW_DAYS = 7;
/** At most this many messages per run (Telegram allows ~30 a second). */
export const MAX_SENDS_PER_RUN = 1000;
const PAUSE_BETWEEN_SENDS_MS = 40;

const DAY_MS = 86_400_000;

/* ------------------------------------------------------------ the wording */

const RULE =
  "From that day, publishing, editing or relisting a home or search needs active publishing access. Browsing and messaging stay free. Live posts stay up through their dates. You can always take them down.";

export function chargingAnnouncementText(startDay: number): string {
  return [
    `<b>Paid publishing starts on ${formatDay(startDay)}.</b>`,
    "Until then, posting your home or your search and editing it stay free.",
    "",
    RULE,
    "",
    `Membership: ${siteUrl("/membership")}`,
  ].join("\n");
}

export function chargingReminderText(startDay: number, today: number): string {
  const days = startDay - today;
  const when = days <= 1 ? "tomorrow" : `in ${days} days`;
  return [
    `<b>Reminder: paid publishing starts ${when}, on ${formatDay(startDay)}.</b>`,
    "",
    RULE,
    "",
    `Membership: ${siteUrl("/membership")}`,
  ].join("\n");
}

/** The last day a membership ending at `endsAt` still counts (Berlin). */
function lastDayOf(endsAt: Date): number {
  return todayInBerlin(new Date(endsAt.getTime() - 1));
}

export function membershipEndingText(endsAt: Date): string {
  return [
    `Your SimbaCasa publishing access runs until <b>${formatDay(lastDayOf(endsAt))}</b>.`,
    "Your profile and messaging stay active. Live posts stay up through their dates. Renew whenever you want to publish, make substantial edits or relist again.",
    "",
    `Renew publishing access: ${siteUrl("/membership")}`,
  ].join("\n");
}

export function membershipEndedText(endsAt: Date): string {
  return [
    `Your SimbaCasa publishing access ended on <b>${formatDay(lastDayOf(endsAt))}</b>.`,
    "Your profile and messaging stay active. Live posts stay up through their dates. Renew whenever you want to publish, make substantial edits or relist again.",
    "",
    `Renew publishing access: ${siteUrl("/membership")}`,
  ].join("\n");
}

export function stayFeedbackReminderText(r: Pick<FeedbackReminder, "stayId" | "listingTitle" | "otherName">): string {
  const who = r.otherName ? ` with ${escapeHtml(r.otherName)}` : "";
  return [
    `How did the stay${who} at <b>${escapeHtml(r.listingTitle)}</b> go?`,
    "Tell us in a tap. Only the SimbaCasa team reads it, never the other person.",
    "",
    siteUrl(`/stays/${r.stayId}/feedback`),
  ].join("\n");
}

/* ---------------------------------------------------------------- sending */

interface Outgoing { userId: string; telegramId: number; key: string; text: string; link?: string }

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
      await botCall("sendMessage", {
        chat_id: message.telegramId, text: message.text, parse_mode: "HTML",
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
      await forget(); // try again tomorrow
      return "retry";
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

/** Charging announcement or reminder, for whichever applies today. */
async function chargingMessages(now: Date, startDay: number, limit: number): Promise<Outgoing[]> {
  const today = todayInBerlin(now);
  if (today >= startDay) return [];
  const isReminder = startDay - today <= REMINDER_DAYS_BEFORE;
  const key = `charging-${isReminder ? "reminder" : "announcement"}:${fromDayNumber(startDay)}`;
  const text = isReminder ? chargingReminderText(startDay, today) : chargingAnnouncementText(startDay);
  // Midday (UTC) of the first paid day: someone with a membership then doesn't need telling.
  const firstPaidMoment = new Date(startDay * DAY_MS + DAY_MS / 2);
  const db = getDb();
  const rows = await db.select({ userId: users.id, telegramId: users.telegramId }).from(users)
    .where(and(
      reachable(),
      notYetSent(key),
      notExists(db.select({ one: sql`1` }).from(publishingMemberships).where(and(
        eq(publishingMemberships.userId, users.id),
        lte(publishingMemberships.startsAt, firstPaidMoment),
        gt(publishingMemberships.endsAt, firstPaidMoment),
      ))),
    ))
    .orderBy(users.id).limit(limit);
  return rows.map((r) => ({ userId: r.userId, telegramId: r.telegramId!, key, text }));
}

/** "Ending soon" and "ended" messages for memberships around their end. */
async function membershipMessages(now: Date, startDay: number, limit: number): Promise<Outgoing[]> {
  const db = getDb();
  const m = publishingMemberships;
  const next = alias(publishingMemberships, "next_membership");
  const later = db.select({ one: sql`1` }).from(next)
    .where(and(eq(next.userId, m.userId), gt(next.endsAt, m.endsAt)));
  const select = (from: Date, to: Date) => db
    .select({ id: m.id, endsAt: m.endsAt, userId: users.id, telegramId: users.telegramId })
    .from(m).innerJoin(users, eq(users.id, m.userId))
    .where(and(reachable(), gt(m.endsAt, from), lte(m.endsAt, to), notExists(later)))
    .orderBy(m.endsAt).limit(limit);

  const out: Outgoing[] = [];
  const ending = await select(now, new Date(now.getTime() + ENDING_DAYS_BEFORE * DAY_MS));
  for (const row of ending) {
    if (!chargingHasStarted(row.endsAt, startDay)) continue; // posting's still free when it ends
    out.push({ userId: row.userId, telegramId: row.telegramId!, key: `membership-ending:${row.id}`,
      text: membershipEndingText(row.endsAt) });
  }
  const ended = await select(new Date(now.getTime() - ENDED_WINDOW_DAYS * DAY_MS), now);
  for (const row of ended) {
    if (!chargingHasStarted(row.endsAt, startDay)) continue;
    out.push({ userId: row.userId, telegramId: row.telegramId!, key: `membership-ended:${row.id}`,
      text: membershipEndedText(row.endsAt) });
  }
  // Drop ones already sent (the key depends on the membership, so it's checked here).
  if (out.length === 0) return out;
  const sent = await db.select({ userId: botNotices.userId, key: botNotices.noticeKey }).from(botNotices)
    .where(sql`(${botNotices.userId}, ${botNotices.noticeKey}) IN (${sql.join(
      out.map((o) => sql`(${o.userId}, ${o.key})`), sql`, `)})`);
  const done = new Set(sent.map((s) => `${s.userId} ${s.key}`));
  return out.filter((o) => !done.has(`${o.userId} ${o.key}`));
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
    .map((r) => ({ userId: r.userId, telegramId: telegramOf.get(r.userId)!, key: keyOf(r), text: stayFeedbackReminderText(r) }));
}

export interface NoticeRun { sent: number; blocked: number; retry: number }

/** Daily (cron): send whatever paid-publishing and stay-feedback messages are due. */
export async function sendMemberNotices(now: Date = new Date()): Promise<NoticeRun> {
  const run: NoticeRun = { sent: 0, blocked: 0, retry: 0 };
  if (!isBotConfigured()) return run;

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
  const startDay = chargingStartDay();
  if (startDay !== null) {
    due.push(...await chargingMessages(now, startDay, MAX_SENDS_PER_RUN));
    due.push(...await membershipMessages(now, startDay, MAX_SENDS_PER_RUN));
  }
  const confirmations = await dueConfirmationNotices(now, MAX_SENDS_PER_RUN);
  for (const row of confirmations) {
    if (!row.telegramId || !row.confirmedAt) continue;
    const today = todayInBerlin(now);
    const sentAt = await firstConfirmationSentAt(getDb(), row, row.confirmedAt);
    const pauseDay = Math.max(todayInBerlin(row.confirmedAt) + CONFIRMATION_DAYS,
      sentAt ? todayInBerlin(sentAt) : today) + CONFIRMATION_GRACE_DAYS;
    if (sentAt && today !== pauseDay - 1) continue;

    const periods = await remainingConfirmationDates(row, today);
    if (!periods.length || periods.every((period) => period.endDay <= today)) continue;
    const title = row.kind === "offer" ? row.title : `Home search in ${row.city}`;
    const dates = periods.map(({ startDay, endDay }) => formatRange(startDay, endDay)).join(" · ");
    const key = confirmationNoticeKey(row.kind, row.id, row.confirmedAt);
    due.push({
      userId: row.userId, telegramId: row.telegramId, key: sentAt ? `${key}:reminder` : key,
      text: [
        sentAt ? "A quick reminder about your post" : "A quick check-in about your post",
        `<b>${escapeHtml(title)}</b>`,
        escapeHtml(dates),
        `Confirm or update your dates in My Posts. If we don't hear from you, we'll temporarily pause your post on ${formatDay(pauseDay)}.`,
        siteUrl("/my-listings"),
      ].join("\n"),
    });
  }
  for (const message of due.slice(0, MAX_SENDS_PER_RUN)) {
    const result = await sendOnce(message, now);
    if (result !== "skipped") run[result]++;
    if (result === "sent") await pause(PAUSE_BETWEEN_SENDS_MS);
  }
  return run;
}
