/**
 * The Telegram Bot API transport, on its own so it can be shared (bot.ts,
 * telegram-posts.ts) and replaced by a mock in tests: every
 * call goes through global fetch.
 *
 * Errors are split in two, because retries depend on it:
 *  - TelegramError: Telegram answered and said no. The outcome is known.
 *  - TelegramUnreachableError: no usable answer (timeout, network, 5xx). The
 *    request may or may not have taken effect, so a send must not simply be
 *    repeated (that is how duplicate group posts happen).
 */
import { isTelegramOn } from "./env";
import { isHostedStaging, isStagingEmailEnvironment } from "./membership-contract";
const API = "https://api.telegram.org";

export class TelegramError extends Error {
  constructor(public method: string, public description: string, public code?: number, public retryAfter?: number) {
    super(`Telegram ${method}: ${description}`);
  }
}

export class TelegramUnreachableError extends Error {
  constructor(public method: string, cause: unknown) {
    super(`Telegram ${method}: no answer (${cause instanceof Error ? cause.message : String(cause)})`);
  }
}

export function isBotConfigured(): boolean {
  return isTelegramOn() && Boolean(botToken());
}

/**
 * The production bot's ID: the number before the colon in its token. It isn't secret, since
 * simbacasa.com's Telegram sign-in link shows it.
 */
const PRODUCTION_BOT_ID = "9269403599";

export function productionBotOutsideProduction(env: Record<string, string | undefined> = process.env): boolean {
  return isStagingEmailEnvironment(env) && (env.TELEGRAM_BOT_TOKEN ?? "").trim().split(":")[0] === PRODUCTION_BOT_ID;
}

export function isIsolatedTelegramBot(expected: string | undefined) {
  const id = process.env.TELEGRAM_BOT_TOKEN?.split(":")[0];
  return Boolean(isBotConfigured() && expected && /^\d+$/.test(expected) && id === expected && id !== PRODUCTION_BOT_ID);
}

function stagingChatIds() {
  return new Set((process.env.STAGING_TELEGRAM_ALLOWED_CHAT_IDS ?? "").split(",")
    .map(id => id.trim()).filter(id => /^-?[1-9]\d*$/.test(id)));
}

function botToken() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (productionBotOutsideProduction()) return undefined;
  if (!isHostedStaging()) return token;
  const botId = token?.split(":")[0];
  if (process.env.STAGING_TELEGRAM_DELIVERY !== "on" || !botId || !/^[1-9]\d*$/.test(botId)
    || botId !== process.env.STAGING_TELEGRAM_BOT_ID || !stagingChatIds().size) return undefined;
  return token;
}

const stagingChatMethods = new Set([
  "sendMessage", "sendSticker", "sendChatAction", "editMessageText", "deleteMessage",
  "getChatMember", "approveChatJoinRequest", "declineChatJoinRequest",
]);

/** One Bot API call. Throws TelegramError or TelegramUnreachableError. */
export async function botCall<T = unknown>(method: string, params: Record<string, unknown>): Promise<T> {
  if (productionBotOutsideProduction()) {
    throw new TelegramError(method, "This staging or preview build has the production bot, so it sends nothing");
  }
  const token = botToken();
  if (!token) throw new TelegramError(method, "Telegram delivery isn't configured for this environment");
  if (isHostedStaging() && method !== "getMe") {
    const allowed = stagingChatIds();
    const userId = String(params.user_id ?? "");
    const allowedUser = userId === "" || allowed.has(userId)
      || (method === "getChatMember" && userId === process.env.STAGING_TELEGRAM_BOT_ID);
    if (!stagingChatMethods.has(method) || !allowed.has(String(params.chat_id ?? "")) || !allowedUser) {
      throw new TelegramError(method, "Telegram destination isn't allowlisted for staging");
    }
  }
  let response: Response;
  try {
    response = await fetch(`${API}/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    throw new TelegramUnreachableError(method, error);
  }
  const body = (await response.json().catch(() => null)) as {
    ok?: boolean; result?: T; description?: string; error_code?: number;
    parameters?: { retry_after?: number };
  } | null;
  if (!body) {
    // No JSON (gateway error page, cut-off body): we can't tell what happened.
    throw new TelegramUnreachableError(method, new Error(`HTTP ${response.status}`));
  }
  if (!body.ok) {
    throw new TelegramError(method, body.description ?? `HTTP ${response.status}`,
      body.error_code ?? response.status, body.parameters?.retry_after);
  }
  return body.result as T;
}

/** Telegram says the message is gone (deleted by hand, or never existed). */
export function isMessageGone(error: unknown): boolean {
  return error instanceof TelegramError
    && /message to edit not found|message_id_invalid|message to delete not found|message can't be edited/i
      .test(error.description);
}

export function isNotModified(error: unknown): boolean {
  return error instanceof TelegramError && /not modified/i.test(error.description);
}

/** The person blocked the bot or never allowed it to write. */
export function isBlockedByUser(error: unknown): boolean {
  return error instanceof TelegramError
    && (error.code === 403 || /bot was blocked|user is deactivated|can't initiate conversation|chat not found|PEER_ID_INVALID/i
      .test(error.description));
}
