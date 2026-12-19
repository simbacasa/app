import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fakeTelegram } from "@/test/telegram-mock";
import { sendCommunityMessage } from "../telegram-direct";

const { claims } = vi.hoisted(() => ({ claims: new Map<string, string>() }));
vi.mock("@/db", () => ({
  getDb: () => ({
    select: () => ({ from: () => ({ where: async () => [{ id: 880001, banned: false, status: "ok", website: "en" }] }) }),
    insert: () => ({
      values: ({ noticeKey, outcome }: { noticeKey: string; outcome: string }) => ({
        onConflictDoNothing: () => ({
          returning: async () => {
            if (claims.has(noticeKey)) return [];
            claims.set(noticeKey, outcome);
            return [{ userId: "test-user" }];
          },
        }),
      }),
    }),
    update: () => ({
      set: ({ outcome }: { outcome: string }) => ({
        where: async () => {
          const key = [...claims.keys()].at(-1);
          if (key) claims.set(key, outcome);
        },
      }),
    }),
  }),
}));

let bot: ReturnType<typeof fakeTelegram>;
beforeEach(() => {
  claims.clear();
  bot = fakeTelegram();
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "synthetic-sticker-bot");
  vi.stubEnv("TELEGRAM_WELCOME_STICKER_ID", "test-welcome");
  vi.stubEnv("TELEGRAM_MEMBERSHIP_STICKER_ID", "test-roar");
  vi.stubEnv("TELEGRAM_CONNECTION_STICKER_ID", "test-found");
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it.each([
  ["welcome", "test-welcome"],
  ["paid", "test-roar"],
  ["combinedOffer", "test-roar"],
  ["combinedSearch", "test-roar"],
  ["connectedGuest", "test-found"],
  ["connectedHost", "test-found"],
] as const)("sends %s with the configured file ID once, after text", async (notice, id) => {
  await sendCommunityMessage("test-user", "milestone", notice, { firstPaidActivation: true });
  await sendCommunityMessage("test-user", "milestone", notice, { firstPaidActivation: true });
  expect(bot.calls.map(call => call.method)).toEqual(["sendMessage", "sendSticker"]);
  expect(bot.calls[1].params).toEqual({ chat_id: 880001, sticker: id });
  expect(claims.get("milestone")).toBe("sent");
});

it.each(["disabled", "rejected", "timeout"] as const)("retains the settled text when the sticker is %s", async outcome => {
  if (outcome === "disabled") vi.stubEnv("TELEGRAM_MEMBERSHIP_STICKER_ID", "");
  bot.script(call => call.method !== "sendSticker" ? undefined : outcome === "timeout" ? "timeout"
    : { ok: false, description: "Bad Request: wrong file identifier", error_code: 400 });
  await sendCommunityMessage("test-user", "milestone", "paid");
  await sendCommunityMessage("test-user", "milestone", "paid");
  expect(bot.calls.map(call => call.method)).toEqual(outcome === "disabled" ? ["sendMessage"] : ["sendMessage", "sendSticker"]);
  expect(claims.get("milestone")).toBe("sent");
});

it.each(["rejected", "failed", "cancelled", "offer", "search", "combinedOffer", "combinedSearch"] as const)(
  "delivers %s without a sticker when there is no eligible milestone", async kind => {
    await sendCommunityMessage("test-user", "text-only", kind);
    expect(bot.calls.map(call => call.method)).toEqual(["sendMessage"]);
  },
);
