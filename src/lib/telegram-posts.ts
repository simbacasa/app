/**
 * Idempotent distribution of website posts to the Telegram group (P0-E).
 *
 * Each post has a stable key ("offer:<listing id>"). syncTelegramPost(key,
 * text) makes the group match: post once, edit in place, take down. It is
 * safe to call any number of times, concurrently, and after failures:
 *
 *  - A per-post advisory lock serialises syncs of the same post, so two
 *    concurrent saves can't both send a new message.
 *  - Unchanged text (same hash) is a no-op: retries cost nothing.
 *  - An edit that fails for any reason other than "message is gone" never
 *    falls back to sending a new post; the next sync retries the edit.
 *  - A send that got no answer is marked "unknown" and is never re-sent
 *    automatically, since it may already be in the group. An admin reconciles
 *    it (see docs/FIRST_PRIDE_SPRINT_1_HANDOVER.md).
 *  - A send that Telegram refused is "failed" and is retried by the daily cron.
 */
import { createHash } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { getDb, withIndependentDb } from "@/db";
import { housingRequests, listings, telegramPosts, users } from "@/db/schema";
import {
  botCall, isBotConfigured, isMessageGone, isNotModified, TelegramError, TelegramUnreachableError,
} from "./telegram-api";
import { liveOfferSql } from "./post-discovery";
import { todayInBerlin } from "./dates";
import type { Executor, Tx } from "./post-limits";

/** "offer:12" is the post in the place's topic; "offer:12:swap" its copy in Home Swapping. */
export type PostKey = `digest:${number}` | `offer:${number}` | `search:${number}` | `offer:${number}:swap` | `search:${number}:swap` | `${"offer" | "search"}:${number}:listing`;

export const searchKey = (requestId: number) => `search:${requestId}` as const;

export const offerKey = (listingId: number) => `offer:${listingId}` as const;

export const swapKey = (key: `offer:${number}` | `search:${number}`): PostKey => `${key}:swap`;

export type SyncOutcome =
  | "skipped" | "unchanged" | "sent" | "edited" | "removed"
  | "edit_deferred" | "send_failed" | "send_unknown" | "held_unknown";

export interface PostTarget { chatId: string; topicId: number | null }

/** The group and topic offers go to, or null when the bot or group isn't configured. */
export function offerTarget(): PostTarget | null {
  const chatId = process.env.TELEGRAM_GROUP_ID;
  if (!isBotConfigured() || !chatId) return null;
  const topic = process.env.TELEGRAM_LISTINGS_TOPIC_ID;
  return { chatId, topicId: topic ? Number(topic) : null };
}

/**
 * Searches go where offers go: the group for their place, same topic
 * (Ezequiel, 9 Dec 2026). No separate "People looking" topic; docs/DECISIONS.md.
 */
export function searchTarget(): PostTarget | null {
  return offerTarget();
}

export function contentHash(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 500);

/**
 * Make the group post for `key` match `text` (null = it shouldn't be up).
 * Never throws for Telegram problems: they are recorded on the row.
 */
export async function syncTelegramPost(
  key: PostKey, content: string | null | ((tx: Tx) => Promise<string | { text: string; previewUrl: string } | null>),
  target: PostTarget | null = offerTarget(),
  button?: { text: string; url: string },
): Promise<SyncOutcome> {
  if (!target) return "skipped";
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('telegram_post'), hashtext(${key}))`);
    const [row] = await tx.select().from(telegramPosts).where(eq(telegramPosts.postKey, key)).limit(1);
    if (key.endsWith(":listing") && row?.chatId && row.chatId !== target.chatId) return "skipped";
    const chatId = row?.chatId ?? target.chatId;
    const payload = typeof content === "function" ? await content(tx) : content;
    const text = typeof payload === "object" && payload ? payload.text : payload;
    const previewUrl = typeof payload === "object" && payload ? payload.previewUrl : undefined;

    if (text === null) {
      if (!row?.messageId) {
        if (row?.state === "unknown" || row?.state === "pending") return "held_unknown";
        if (row && row.state !== "removed") await save(tx, key, { state: "removed", lastError: null });
        await mirror(tx, key, null);
        return "unchanged";
      }
      try {
        await deleteOrStrike(chatId, row.messageId, key);
      } catch (error) {
        if (!key.endsWith(":listing")) throw error;
        await save(tx, key, { lastError: errorText(error), attempts: row.attempts + 1 });
        return "edit_deferred";
      }
      await save(tx, key, { state: "removed", messageId: null, contentHash: null, lastError: null });
      await mirror(tx, key, null);
      return "removed";
    }

    // The place changed, so the topic did: take the old message down and post in the new topic.
    // (Rows from before topics were stored have no topic and stay where they are.)
    const moved = Boolean(row?.messageId && row.topicId !== null && row.topicId !== target.topicId);
    if (moved) await deleteOrStrike(chatId, row!.messageId!, key);
    const messageId = moved ? null : row?.messageId;

    const replyMarkup = button ? { inline_keyboard: [[button]] } : undefined;
    const preview = previewUrl ? { url: previewUrl, prefer_large_media: true } : { is_disabled: true };
    const hash = contentHash(previewUrl ? JSON.stringify([text, button, previewUrl])
      : button ? JSON.stringify([text, button]) : text);
    if (messageId && row!.state === "sent" && row!.contentHash === hash) return "unchanged";

    if (row && messageId) {
      try {
        await botCall("editMessageText", {
          chat_id: chatId, message_id: messageId, text, parse_mode: "HTML",
          link_preview_options: preview, reply_markup: replyMarkup,
        });
        await save(tx, key, { state: "sent", contentHash: hash, lastError: null });
        return "edited";
      } catch (error) {
        if (isNotModified(error)) {
          await save(tx, key, { state: "sent", contentHash: hash, lastError: null });
          return "unchanged";
        }
        if (!isMessageGone(error)) {
          // Timeout, rate limit, server error…: keep the message, retry the edit later.
          await save(tx, key, { lastError: errorText(error), attempts: (row.attempts ?? 0) + 1 });
          return "edit_deferred";
        }
        // Someone deleted the post by hand: post it again below.
      }
    } else if (!moved && (row?.state === "unknown" || row?.state === "pending")) {
      // A previous send may have gone out. Don't risk a duplicate.
      return "held_unknown";
    }

    // Claim the send in its own committed write, outside this transaction: if
    // the process dies after Telegram accepted the message, the row still says
    // "pending" and no later sync will post it a second time.
    await withIndependentDb((db) => save(db, key, {
      state: "pending", chatId: target.chatId, topicId: target.topicId, messageId: null,
    }));
    try {
      const sent = await botCall<{ message_id: number }>("sendMessage", {
        chat_id: target.chatId, text, parse_mode: "HTML",
        ...(target.topicId ? { message_thread_id: target.topicId } : {}),
        link_preview_options: preview, reply_markup: replyMarkup,
      });
      await save(tx, key, {
        state: "sent", messageId: sent.message_id, contentHash: hash, lastError: null,
        attempts: (row?.attempts ?? 0) + 1,
      });
      await mirror(tx, key, sent.message_id);
      return "sent";
    } catch (error) {
      const known = error instanceof TelegramError;
      await save(tx, key, {
        state: known ? "failed" : "unknown", messageId: null, lastError: errorText(error),
        attempts: (row?.attempts ?? 0) + 1,
      });
      await mirror(tx, key, null);
      if (!known && !(error instanceof TelegramUnreachableError)) throw error;
      return known ? "send_failed" : "send_unknown";
    }
  });
}

/** For a post that is being deleted outright. Never throws. */
export async function removeTelegramPost(key: PostKey, legacyMessageId?: number | null): Promise<void> {
  try {
    const [row] = await getDb().select({ messageId: telegramPosts.messageId }).from(telegramPosts)
      .where(eq(telegramPosts.postKey, key)).limit(1);
    if (!row && legacyMessageId) {
      // A post from before telegram_posts existed and wasn't backfilled.
      await getDb().insert(telegramPosts).values({ postKey: key, messageId: legacyMessageId, state: "sent" })
        .onConflictDoNothing();
    }
    await syncTelegramPost(key, null);
  } catch (error) {
    console.warn(`Telegram: couldn't take down ${key}:`, errorText(error));
  }
}

/** Posts whose last attempt didn't finish cleanly: for the daily retry and admins. */
export async function postsNeedingAttention() {
  return getDb().select().from(telegramPosts)
    .where(inArray(telegramPosts.state, ["failed", "unknown", "pending"]));
}

/** Posts with a deferred edit (still live, but the last edit didn't go through). */
/** Refresh an offer when one of its periods passed since the group post was synced. */
export async function offersWithExpiredPeriods() {
  const today = todayInBerlin();
  return getDb().select({ postKey: telegramPosts.postKey }).from(telegramPosts)
    .where(sql`${telegramPosts.postKey} LIKE 'offer:%' AND ${telegramPosts.messageId} IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM listings l JOIN availability_blocks b ON b.listing_id = l.id
        WHERE ${telegramPosts.postKey} = 'offer:' || l.id::text AND l.status = 'published'
          AND b.end_day <= ${today}
          AND DATE '1970-01-01' + b.end_day > (${telegramPosts.updatedAt} AT TIME ZONE 'Europe/Berlin')::date
      )`);
}

export async function inactiveOfferPosts() {
  const today = todayInBerlin();
  return getDb().select({ postKey: telegramPosts.postKey }).from(telegramPosts)
    .where(sql`${telegramPosts.postKey} LIKE 'offer:%' AND ${telegramPosts.messageId} IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM listings l WHERE l.id::text = split_part(${telegramPosts.postKey}, ':', 2)
          AND ${sql.raw(liveOfferSql(String(today)))}
      )`);
}

export async function inactiveSearchPosts() {
  const today = todayInBerlin();
  return getDb().select({ postKey: telegramPosts.postKey }).from(telegramPosts)
    .where(sql`${telegramPosts.postKey} LIKE 'search:%' AND ${telegramPosts.messageId} IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM ${housingRequests} AS r JOIN ${users} AS u ON u.id = r.seeker_id
        WHERE split_part(${telegramPosts.postKey}, ':', 2) = r.id::text
          AND r.status = 'open' AND (r.check_out IS NULL OR r.check_out > ${today})
          AND u.member_status = 'member' AND NOT u.is_banned AND u.id_check_status = 'verified'
      )`);
}

export async function postsWithDeferredEdits() {
  return getDb().select().from(telegramPosts)
    .where(sql`${telegramPosts.state} = 'sent' AND ${telegramPosts.lastError} IS NOT NULL`);
}

/** An admin checked the group by hand: the "unknown" send did (or didn't) arrive. */
export async function resolveUnknownPost(key: PostKey, messageId: number | null) {
  await getDb().update(telegramPosts).set(messageId
    ? { state: "sent", messageId, contentHash: null, lastError: null, updatedAt: new Date() }
    : { state: "failed", lastError: "resolved by admin: not in the group", updatedAt: new Date() })
    .where(eq(telegramPosts.postKey, key));
}

async function save(tx: Executor, key: PostKey, values: Partial<typeof telegramPosts.$inferInsert>) {
  await tx.insert(telegramPosts).values({ postKey: key, ...values, updatedAt: new Date() })
    .onConflictDoUpdate({ target: telegramPosts.postKey, set: { ...values, updatedAt: new Date() } });
}

/** Keep listings.telegram_message_id in step, for the previous app version. */
async function mirror(tx: Tx, key: PostKey, messageId: number | null) {
  const [kind, id, copy] = key.split(":");
  if (copy || kind === "digest") return; // the Home Swapping copy isn't mirrored on the post
  if (kind === "offer") {
    await tx.update(listings).set({ telegramMessageId: messageId }).where(eq(listings.id, Number(id)));
  } else {
    await tx.update(housingRequests).set({ telegramMessageId: messageId }).where(eq(housingRequests.id, Number(id)));
  }
}

/**
 * Delete the post; if Telegram won't (old messages sometimes can't be),
 * strike it through instead so nobody chases a place that's gone.
 */
async function deleteOrStrike(chatId: string, messageId: number, key: PostKey) {
  try {
    await botCall("deleteMessage", { chat_id: chatId, message_id: messageId });
  } catch (error) {
    if (isMessageGone(error)) return;
    await botCall("editMessageText", {
      chat_id: chatId, message_id: messageId,
      reply_markup: { inline_keyboard: [] }, link_preview_options: { is_disabled: true },
      text: key.includes("search:") ? "This home search is closed." : "This place is no longer available.",
    }).catch((e) => { if (!isMessageGone(e)) throw e; });
  }
}
