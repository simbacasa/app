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
import { isStagingEmailEnvironment } from "./membership-contract";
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
  return isTelegramOn() && Boolean(process.env.TELEGRAM_BOT_TOKEN);
}

/** One Bot API call. Throws TelegramError or TelegramUnreachableError. */
export async function botCall<T = unknown>(method: string, params: Record<string, unknown>): Promise<T> {
  if (isStagingEmailEnvironment() && /^(send|editMessage|deleteMessage|forwardMessage|copyMessage)/.test(method)) {
    const allowed = (process.env.STAGING_TELEGRAM_TEST_CHAT_IDS ?? "").split(",").map(id => id.trim());
    const chatId = String(params.chat_id ?? "");
    if (!/^-?[1-9][0-9]*$/.test(chatId) || !allowed.includes(chatId)) {
      throw new TelegramError(method, "Recipient is outside the staging Telegram allowlist");
    }
  }
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new TelegramError(method, "TELEGRAM_BOT_TOKEN isn't set");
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
