import { describe, it, expect, vi, afterEach } from "vitest";
import { isTelegramConfigured, isTelegramOn } from "../env";
import { isBotConfigured } from "../telegram-api";

afterEach(() => vi.unstubAllEnvs());

describe("the Telegram switch", () => {
  it("is on in production and off in local development unless set", () => {
    vi.stubEnv("TELEGRAM", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(isTelegramOn()).toBe(true);
    vi.stubEnv("NODE_ENV", "development");
    expect(isTelegramOn()).toBe(false);
    vi.stubEnv("TELEGRAM", "on");
    expect(isTelegramOn()).toBe(true);
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("TELEGRAM", "off");
    expect(isTelegramOn()).toBe(false);
  });

  it("turns off sign-in and the bot together, even with keys", () => {
    vi.stubEnv("TELEGRAM_CLIENT_ID", "id");
    vi.stubEnv("TELEGRAM_CLIENT_SECRET", "secret");
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "token");
    vi.stubEnv("TELEGRAM", "off");
    expect([isTelegramConfigured(), isBotConfigured()]).toEqual([false, false]);
    vi.stubEnv("TELEGRAM", "on");
    expect([isTelegramConfigured(), isBotConfigured()]).toEqual([true, true]);
  });
});
