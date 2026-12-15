import { membershipNoticeCopy, type MembershipNotice, type NoticeDetails } from "./telegram-membership-copy";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { botNotices, users } from "@/db/schema";
import { botCall, isBlockedByUser, isBotConfigured, TelegramError } from "./telegram-api";
import { communityMessageKinds, telegramCommunityCopy, type CommunityMessage } from "./telegram-community-copy";

export async function telegramPrefersGerman(userId: string): Promise<boolean> {
  const [person] = await getDb().select({ website: users.websiteLanguage, telegram: users.telegramLanguage })
    .from(users).where(eq(users.id, userId));
  return (person?.website ?? person?.telegram ?? "en") === "de";
}

export function communityMessagePayload(chatId: number, kind: CommunityMessage | MembershipNotice, de: boolean,
  details?: NoticeDetails) {
  const copy = communityMessageKinds.includes(kind as CommunityMessage)
    ? telegramCommunityCopy(kind as CommunityMessage, de, details?.id ? { id: details.id, title: details.title } : undefined)
    : membershipNoticeCopy(kind as MembershipNotice, de, details);
  const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const base = (process.env.BETTER_AUTH_URL ?? "http://localhost:4000").replace(/\/$/, "");
  return {
    chat_id: chatId, parse_mode: "HTML",
    text: [`<b>${escape(copy.heading)}</b>`, escape(copy.body)].filter(Boolean).join("\n\n"),
    link_preview_options: { is_disabled: true },
    reply_markup: { inline_keyboard: [[{ text: copy.button, url: base + copy.path + (de ? "?lang=de" : "") }]] },
  };
}

/** A confirmed send and an ambiguous send both retain their claims. */
export async function sendCommunityMessage(userId: string, noticeKey: string, kind: CommunityMessage | MembershipNotice,
  options: { details?: NoticeDetails; firstPaidActivation?: boolean } = {}) {
  if (!isBotConfigured()) return;
  try {
    const db = getDb();
    const [person] = await db.select({ id: users.telegramId, banned: users.isBanned, status: users.botDmStatus })
      .from(users).where(eq(users.id, userId));
    if (!person?.id || person.banned || person.status === "blocked") return;
    const de = await telegramPrefersGerman(userId);
    const [claim] = await db.insert(botNotices).values({ userId, noticeKey, outcome: "sending" })
      .onConflictDoNothing().returning({ userId: botNotices.userId });
    if (!claim) return;
    const key = and(eq(botNotices.userId, userId), eq(botNotices.noticeKey, noticeKey));
    try {
      await botCall("sendMessage", communityMessagePayload(person.id, kind, de, options.details));
      await db.update(botNotices).set({ outcome: "sent" }).where(key);
      const sticker = ({
        welcome: process.env.TELEGRAM_WELCOME_STICKER_ID,
        paid: process.env.TELEGRAM_MEMBERSHIP_STICKER_ID,
        combinedOffer: options.firstPaidActivation ? process.env.TELEGRAM_MEMBERSHIP_STICKER_ID : undefined,
        combinedSearch: options.firstPaidActivation ? process.env.TELEGRAM_MEMBERSHIP_STICKER_ID : undefined,
        connectedGuest: process.env.TELEGRAM_CONNECTION_STICKER_ID,
        connectedHost: process.env.TELEGRAM_CONNECTION_STICKER_ID,
      } as Partial<Record<CommunityMessage | MembershipNotice, string>>)[kind];
      if (sticker) {
        // The text claim is already settled. Never retry a sticker after an ambiguous send.
        await botCall("sendSticker", { chat_id: person.id, sticker }).catch(() => {
          console.warn("Telegram milestone sticker delivery failed", kind);
        });
      }
    } catch (error) {
      if (isBlockedByUser(error)) {
        await db.update(botNotices).set({ outcome: "blocked" }).where(key);
        await db.update(users).set({ botDmStatus: "blocked" }).where(eq(users.id, userId));
      } else if (error instanceof TelegramError && error.code === 429) {
        await db.delete(botNotices).where(key);
      } else {
        console.warn("Telegram direct notification outcome needs review", noticeKey);
      }
    }
  } catch {
    console.warn("Telegram direct notification could not be recorded", noticeKey);
  }
}
