import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { users, type User } from "@/db/schema";
import { botCall, isBlockedByUser, isBotConfigured } from "./telegram-api";
import { Refusal } from "./refusal";

type TelegramAccount = Pick<User, "id" | "telegramId" | "telegramHandle">;
type Lookup = { status: "verified"; handle: string } | { status: "missing" | "unavailable" };
type TelegramIdentity = { id: number; username?: string };

export function normaliseTelegramUsername(value: string | null | undefined): string | null {
  const name = value?.trim().replace(/^@/, "");
  return name && /^[A-Za-z0-9_]{4,32}$/.test(name) ? `@${name}` : null;
}

async function currentTelegramUsername(id: number): Promise<Lookup> {
  if (!Number.isSafeInteger(id) || id <= 0 || !isBotConfigured()) return { status: "unavailable" };
  try {
    let identity: TelegramIdentity;
    try {
      const chat = await botCall<TelegramIdentity & { type: string }>("getChat", { chat_id: id });
      if (chat?.type !== "private") return { status: "unavailable" };
      identity = chat;
    } catch (error) {
      const group = process.env.TELEGRAM_GROUP_ID;
      if (!group || !isBlockedByUser(error)) throw error;
      const member = await botCall<{ user: TelegramIdentity }>("getChatMember", { chat_id: group, user_id: id });
      identity = member?.user;
    }
    if (identity?.id !== id) return { status: "unavailable" };
    const handle = normaliseTelegramUsername(identity.username);
    return handle ? { status: "verified", handle } : { status: "missing" };
  } catch {
    return { status: "unavailable" };
  }
}

/** Update only the Telegram account that was actually looked up. A failed lookup never clears the last known handle. */
export async function refreshTelegramUsername(user: TelegramAccount, db?: Pick<ReturnType<typeof getDb>, "update">): Promise<Lookup> {
  if (!user.telegramId) return { status: "unavailable" };
  const result = await currentTelegramUsername(user.telegramId);
  if (result.status === "unavailable") return result;
  const handle = result.status === "verified" ? result.handle : null;
  if (handle === user.telegramHandle) return result;
  const [updated] = await (db ?? getDb()).update(users).set({ telegramHandle: handle, updatedAt: new Date() })
    .where(and(eq(users.id, user.id), eq(users.telegramId, user.telegramId),
      sql`${users.telegramHandle} is not distinct from ${user.telegramHandle}`))
    .returning({ id: users.id });
  return updated ? result : { status: "unavailable" };
}

class PublishingTelegramError extends Refusal {
  constructor(readonly status: "missing" | "unavailable") {
    super(status === "missing" ? "Set a Telegram username to publish this post."
      : "We couldn't check your Telegram username. Try again shortly.");
  }
}

/**
 * Telegram often can't answer for people who don't let the bot write to them. The username
 * saved from their own Telegram sign-in then counts, as it does when members contact them.
 */
export async function requirePublishingTelegram(user: TelegramAccount, db?: Pick<ReturnType<typeof getDb>, "update">) {
  const result = await refreshTelegramUsername(user, db);
  if (result.status === "unavailable" && normaliseTelegramUsername(user.telegramHandle)) return;
  if (result.status !== "verified") throw new PublishingTelegramError(result.status === "missing" ? "missing" : "unavailable");
}

export function publishingTelegramErrorResponse(error: unknown): Response | null {
  if (!(error instanceof PublishingTelegramError)) return null;
  return Response.json({ needsTelegramUsername: error.status, error: error.message },
    { status: error.status === "missing" ? 403 : 503 });
}
