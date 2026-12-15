import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";

const botCall = vi.fn();
vi.mock("../telegram-api", async (orig) => ({
  ...(await orig<typeof import("../telegram-api")>()),
  botCall: (...a: unknown[]) => botCall(...a),
  isBotConfigured: () => true,
}));
const { telegramCommunityStatus } = await import("../telegram-community");
const { TelegramError } = await import("../telegram-api");

const user = { id: "u1", email: "u1@users.telegram.invalid", telegramId: 123 };
beforeEach(() => {
  vi.stubEnv("TELEGRAM_GROUP_ID", "-1001");
  botCall.mockImplementation(async (method: string, payload: { user_id?: number }) =>
    method === "getMe" ? { id: 456 } : payload?.user_id === 456 ? { status: "administrator" } : { status: "member" });
});
afterEach(() => { vi.unstubAllEnvs(); botCall.mockReset(); });

describe("Telegram group membership", () => {
  it("lets members, admins and the owner in", async () => {
    for (const status of ["member", "administrator", "creator"]) {
      botCall.mockImplementation(async (method: string, payload: { user_id?: number }) =>
        method === "getMe" ? { id: 456 } : payload?.user_id === 456 ? { status: "administrator" } : { status });
      expect(await telegramCommunityStatus(user)).toBe("member");
    }
  });

  it("treats someone Telegram has never seen in the group as outside", async () => {
    botCall.mockRejectedValueOnce(new TelegramError("getChatMember", "Bad Request: PARTICIPANT_ID_INVALID", 400));
    expect(await telegramCommunityStatus(user)).toBe("outside");
    botCall.mockResolvedValueOnce({ status: "left" });
    expect(await telegramCommunityStatus(user)).toBe("outside");
  });

  it("fails closed if the bot cannot check other group members", async () => {
    vi.stubEnv("TELEGRAM_GROUP_ID", "-2001");
    botCall.mockImplementation(async (method: string) => method === "getMe" ? { id: 456 } : { status: "member" });
    expect(await telegramCommunityStatus(user)).toBe("unavailable");
    expect(botCall).not.toHaveBeenCalledWith("getChatMember", { chat_id: "-2001", user_id: 123 });
  });

  it("says unavailable only when the check itself fails", async () => {
    botCall.mockRejectedValueOnce(new TelegramError("getChatMember", "Bad Request: chat not found", 400));
    expect(await telegramCommunityStatus(user)).toBe("unavailable");
  });
});
