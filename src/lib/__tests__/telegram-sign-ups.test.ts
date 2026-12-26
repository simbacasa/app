import { describe, expect, it, vi } from "vitest";

vi.mock("@/db", () => ({ getSql: vi.fn() }));
import { telegramSignUpsEnabled } from "../telegram-sign-ups";

describe("HQ Telegram sign-ups page", () => {
  it("exists on staging only", () => {
    expect(telegramSignUpsEnabled({ VERCEL_ENV: "preview" })).toBe(true);
    expect(telegramSignUpsEnabled({ APP_ENV: "staging" })).toBe(true);
    expect(telegramSignUpsEnabled({ VERCEL_ENV: "production" })).toBe(false);
    expect(telegramSignUpsEnabled({ VERCEL_ENV: "production", APP_ENV: "staging" })).toBe(false);
    expect(telegramSignUpsEnabled({ VERCEL_ENV: "preview", APP_ENV: "production" })).toBe(false);
    expect(telegramSignUpsEnabled({})).toBe(false);
  });
});
