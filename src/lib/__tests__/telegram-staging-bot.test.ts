import { afterEach, describe, expect, it, vi } from "vitest";
import { botCall, productionBotOutsideProduction, TelegramError } from "../telegram-api";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const productionBot = "9269403599:production-secret";
const testBot = "9082279773:test-secret";

function recordTelegramCalls() {
  const methods: string[] = [];
  vi.stubGlobal("fetch", async (input: string | URL | Request) => {
    methods.push(String(input).split("/").pop() ?? "");
    return Response.json({ ok: true, result: { message_id: 1 } });
  });
  return methods;
}

describe("Telegram on staging and preview builds", () => {
  it("requires the staging bot and allows only the configured chat IDs", async () => {
    vi.stubEnv("APP_ENV", "");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("TELEGRAM_BOT_TOKEN", testBot);
    const methods = recordTelegramCalls();
    await expect(botCall("sendMessage", { chat_id: 123456789 })).rejects.toBeInstanceOf(TelegramError);
    vi.stubEnv("STAGING_TELEGRAM_DELIVERY", "on");
    vi.stubEnv("STAGING_TELEGRAM_BOT_ID", "9082279773");
    vi.stubEnv("STAGING_TELEGRAM_ALLOWED_CHAT_IDS", "123456789,-1001234567890");
    await expect(botCall("sendMessage", { chat_id: 42 })).rejects.toBeInstanceOf(TelegramError);
    await expect(botCall("approveChatJoinRequest", { chat_id: -1001234567890, user_id: 42 })).rejects.toBeInstanceOf(TelegramError);
    await botCall("sendMessage", { chat_id: 123456789, text: "Welcome" });
    await botCall("sendMessage", { chat_id: -1001234567890, text: "New home" });
    expect(methods).toEqual(["sendMessage", "sendMessage"]);
  });

  it("sends nothing at all when given the production bot", async () => {
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("APP_ENV", "staging");
    vi.stubEnv("TELEGRAM_BOT_TOKEN", ` ${productionBot} `);
    const methods = recordTelegramCalls();
    expect(productionBotOutsideProduction()).toBe(true);
    for (const method of ["sendMessage", "editMessageText", "deleteMessage", "approveChatJoinRequest", "getChatMember"]) {
      await expect(botCall(method, { chat_id: -1001234567890, user_id: 42 })).rejects.toBeInstanceOf(TelegramError);
    }
    expect(methods).toEqual([]);
  });

  it("leaves production and local development alone", async () => {
    vi.stubEnv("APP_ENV", "");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("TELEGRAM_BOT_TOKEN", productionBot);
    expect(productionBotOutsideProduction()).toBe(false);
    const methods = recordTelegramCalls();
    await botCall("sendMessage", { chat_id: 123456789, text: "Welcome" });
    expect(methods).toEqual(["sendMessage"]);

    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS", undefined);
    vi.stubEnv("TELEGRAM_BOT_TOKEN", testBot);
    expect(productionBotOutsideProduction()).toBe(false);
  });
});
