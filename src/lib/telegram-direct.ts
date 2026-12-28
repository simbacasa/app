import { membershipNoticeCopy, type MembershipNotice, type NoticeDetails } from "./telegram-membership-copy";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { botNotices, users } from "@/db/schema";
import { botCall, isBlockedByUser, isBotConfigured, TelegramError } from "./telegram-api";
import { communityMessageKinds, telegramCommunityCopy, type CommunityMessage } from "./telegram-community-copy";

export function communityMessagePayload(chatId: number, kind: CommunityMessage | MembershipNotice, de: boolean,
  details?: NoticeDetails) {
  const copy = communityMessageKinds.includes(kind as CommunityMessage)
    ? telegramCommunityCopy(kind as CommunityMessage, de, details?.id ? { id: details.id, title: details.title } : undefined)
    : membershipNoticeCopy(kind as MembershipNotice, de, details);
  return directMessagePayload(chatId, copy, de);
}

export type DirectCopy = { heading: string; body: string; button: string; path: string; second?: { button: string; path: string };
  /** Shown first. The only button that leaves our site. */
  groupLink?: string };

export function directMessagePayload(chatId: number, copy: DirectCopy, de = false) {
  const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const base = (process.env.BETTER_AUTH_URL ?? "http://localhost:4000").replace(/\/$/, "");
  const button = ({ button, path }: { button: string; path: string }) =>
    [{ text: button, url: base + path + (de ? (path.includes("?") ? "&lang=de" : "?lang=de") : "") }];
  return {
    chat_id: chatId, parse_mode: "HTML",
    text: [`<b>${escape(copy.heading)}</b>`, escape(copy.body)].filter(Boolean).join("\n\n"),
    link_preview_options: { is_disabled: true },
    reply_markup: { inline_keyboard: [...(copy.groupLink ? [[{ text: "Join the Telegram group", url: copy.groupLink }]] : []), button(copy), ...(copy.second ? [button(copy.second)] : [])] },
  };
}

export function englishCommunityMessage(chatId: number, kind: CommunityMessage | MembershipNotice, details?: NoticeDetails) {
  return communityMessagePayload(chatId, kind, false, details);
}

/** "unreachable" means Telegram can't deliver to this person, so an email may take over. */
export type CommunityDelivery = "handled" | "unreachable" | "retry" | "uncertain";

const longestWaitSeconds = 10;

export async function sendCommunityMessage(userId: string, noticeKey: string, kind: CommunityMessage | MembershipNotice,
  options: { details?: NoticeDetails; firstPaidActivation?: boolean } = {}): Promise<CommunityDelivery> {
  const sticker = ({
    welcome: process.env.TELEGRAM_WELCOME_STICKER_ID,
    paid: process.env.TELEGRAM_MEMBERSHIP_STICKER_ID,
    combinedOffer: options.firstPaidActivation ? process.env.TELEGRAM_MEMBERSHIP_STICKER_ID : undefined,
    combinedSearch: options.firstPaidActivation ? process.env.TELEGRAM_MEMBERSHIP_STICKER_ID : undefined,
    connectedHost: process.env.TELEGRAM_CONNECTION_STICKER_ID,
  } as Partial<Record<CommunityMessage | MembershipNotice, string>>)[kind];
  return sendDirect(userId, noticeKey, chatId => englishCommunityMessage(chatId, kind, options.details), { sticker });
}

/**
 * A confirmed send and an ambiguous send both retain their claims.
 * Suspended people hear nothing, except about the suspension itself.
 */
export async function sendDirect(userId: string, noticeKey: string,
  payload: (chatId: number) => ReturnType<typeof directMessagePayload>,
  { sticker, evenSuspended = false }: { sticker?: string; evenSuspended?: boolean } = {}): Promise<CommunityDelivery> {
  if (!isBotConfigured()) return "unreachable";
  try {
    const db = getDb();
    const [person] = await db.select({ id: users.telegramId, banned: users.isBanned, status: users.botDmStatus })
      .from(users).where(eq(users.id, userId));
    if (!person || (person.banned && !evenSuspended)) return "handled";
    if (!person.id || person.status === "blocked") return "unreachable";
    const [claim] = await db.insert(botNotices).values({ userId, noticeKey, outcome: "sending" })
      .onConflictDoNothing().returning({ userId: botNotices.userId });
    if (!claim) return "handled";
    const key = and(eq(botNotices.userId, userId), eq(botNotices.noticeKey, noticeKey));
    try {
      const message = payload(person.id);
      await botCall("sendMessage", message).catch(async error => {
        // Telegram is busy and didn't accept it: wait as told, once, if it's short.
        if (!(error instanceof TelegramError) || error.code !== 429 || (error.retryAfter ?? longestWaitSeconds + 1) > longestWaitSeconds) throw error;
        await new Promise(resolve => setTimeout(resolve, error.retryAfter! * 1000));
        await botCall("sendMessage", message);
      });
      await db.update(botNotices).set({ outcome: "sent" }).where(key);
      if (sticker) {
        // The text claim is already settled. Never retry a sticker after an ambiguous send.
        await botCall("sendSticker", { chat_id: person.id, sticker }).catch(() => {
          console.warn("Telegram milestone sticker delivery failed", noticeKey);
        });
      }
    } catch (error) {
      if (isBlockedByUser(error)) {
        await db.update(botNotices).set({ outcome: "blocked" }).where(key);
        await db.update(users).set({ botDmStatus: "blocked" }).where(eq(users.id, userId));
        return "unreachable";
      } else if (error instanceof TelegramError && error.code === 429) {
        await db.delete(botNotices).where(key);
        return "retry";
      } else {
        console.warn("Telegram direct notification outcome needs review", noticeKey);
        return "uncertain";
      }
    }
  } catch {
    console.warn("Telegram direct notification could not be recorded", noticeKey);
    return "uncertain";
  }
  return "handled";
}
