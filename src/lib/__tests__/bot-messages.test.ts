import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";

const botCall = vi.fn();
const set = vi.fn(() => ({ where: vi.fn() }));
vi.mock("@/db", () => ({ getDb: () => ({ update: () => ({ set }) }) }));
vi.mock("../telegram-api", async (orig) => ({
  ...(await orig<typeof import("../telegram-api")>()),
  botCall: (...a: unknown[]) => botCall(...a),
  isBotConfigured: () => true,
}));
const { botCanMessage } = await import("../bot-messages");
const { TelegramError, TelegramUnreachableError } = await import("../telegram-api");

const person = { id: "u1", telegramId: 123, botDmStatus: "unknown" as const };
beforeEach(() => { botCall.mockReset(); set.mockClear(); });
afterEach(() => vi.unstubAllEnvs());

describe("whether the bot may message someone", () => {
  it("checks with a typing action, sending nothing, and remembers yes", async () => {
    botCall.mockResolvedValueOnce(true);
    expect(await botCanMessage(person)).toBe("ok");
    expect(botCall).toHaveBeenCalledWith("sendChatAction", { chat_id: 123, action: "typing" });
    expect(set).toHaveBeenCalledWith({ botDmStatus: "ok" });
  });

  it("says off when they left Allow messages off or never pressed Start", async () => {
    botCall.mockRejectedValueOnce(new TelegramError("sendChatAction", "Forbidden: bot can't initiate conversation with a user", 403));
    expect(await botCanMessage(person)).toBe("off");
    expect(set).toHaveBeenCalledWith({ botDmStatus: "blocked" });
    botCall.mockRejectedValueOnce(new TelegramError("sendChatAction", "Bad Request: PEER_ID_INVALID", 400));
    expect(await botCanMessage(person)).toBe("off");
  });

  it("doesn't hold anyone up when Telegram can't be reached", async () => {
    botCall.mockRejectedValueOnce(new TelegramUnreachableError("sendChatAction", new Error("timeout")));
    expect(await botCanMessage(person)).toBe("ok");
  });

  it("skips the check for accounts without Telegram (test logins)", async () => {
    expect(await botCanMessage({ ...person, telegramId: null })).toBe("ok");
    expect(botCall).not.toHaveBeenCalled();
  });
});
