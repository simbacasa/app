import type { MatchNotificationConnection } from "./match-notification-preference";
/**
 * Whether the SimbaCasa bot may write to someone on Telegram.
 *
 * Telegram's sign-in screen has an "Allow messages" switch that starts off,
 * and sites can't turn it on for people. So right after signing in we check,
 * without sending anything: a "typing…" action works only if the bot may
 * write to them. If it can't, joining asks them to open the bot and press
 * Start (the webhook records that). Decided by Ezequiel, 9 Dec 2026:
 * docs/DECISIONS.md.
 */
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users, type User } from "@/db/schema";
import { botCall, isBlockedByUser, isBotConfigured } from "./telegram-api";

export type BotReach = "ok" | "off";

export async function botCanMessage(user: Pick<User, "id" | "telegramId" | "botDmStatus">): Promise<BotReach> {
  // Nothing to check without the bot or a Telegram account (test logins).
  if (!isBotConfigured() || !user.telegramId) return "ok";
  try {
    await botCall("sendChatAction", { chat_id: user.telegramId, action: "typing" });
  } catch (error) {
    if (!isBlockedByUser(error)) return "ok"; // Telegram is down: don't hold anyone up.
    if (user.botDmStatus !== "blocked") {
      await getDb().update(users).set({ botDmStatus: "blocked" }).where(eq(users.id, user.id));
    }
    return "off";
  }
  if (user.botDmStatus !== "ok") {
    await getDb().update(users).set({ botDmStatus: "ok" }).where(eq(users.id, user.id));
  }
  return "ok";
}

let username: Promise<string | null> | null = null;

/** The bot's @username, for the t.me link. Asked once per server process. */
export function botUsername(): Promise<string | null> {
  username ??= botCall<{ username?: string }>("getMe", {})
    .then((me) => me.username ?? null)
    .catch(() => { username = null; return null; });
  return username;
}

export function knownNotificationConnection(user: Pick<User, "telegramId" | "botDmStatus">, next: string): MatchNotificationConnection | undefined {
  if (!isBotConfigured()) return { connected: false };
  if (user.telegramId && user.botDmStatus === "ok") return { connected: true };
  if (!user.telegramId) return { connected: false, href: `/sign-in?${new URLSearchParams({ next })}`, label: "Connect Telegram" };
  return undefined;
}

export async function notificationConnection(user: Pick<User, "telegramId" | "botDmStatus">, next: string): Promise<MatchNotificationConnection> {
  const known = knownNotificationConnection(user, next);
  if (known) return known;
  const bot = await botUsername();
  return bot ? { connected: false, href: `https://t.me/${encodeURIComponent(bot)}?start=matches`, label: "Open the bot and press Start" }
    : { connected: false };
}
