import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";

const botCall = vi.fn();
vi.mock("../telegram-api", async (orig) => ({
  ...(await orig<typeof import("../telegram-api")>()),
  botCall: (...a: unknown[]) => botCall(...a),
  isBotConfigured: () => true,
}));
const { groupInviteLink, telegramCommunityStatus } = await import("../telegram-community");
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

describe("the link to the group", () => {
  const link = "https://t.me/+test";
  const member = { ...user, memberStatus: "member", idCheckStatus: "verified", isBanned: false,
    onboardingCompletedAt: new Date(), onboardingProfileAt: null, houseRulesAcceptedAt: null } as Parameters<typeof groupInviteLink>[0];
  /** Each test has its own link, because a checked link is remembered. */
  const telegram = (status: string, edited: object | Error = { creates_join_request: true, is_revoked: false }) =>
    botCall.mockImplementation(async (method: string, payload: { user_id?: number }) => {
      if (method === "getMe") return { id: 456 };
      if (method !== "editChatInviteLink") return { status: payload?.user_id === 456 ? "administrator" : status };
      if (edited instanceof Error) throw edited;
      return edited;
    });

  it("is only for finished members who aren't in the group and weren't taken out", async () => {
    vi.stubEnv("TELEGRAM_GROUP_INVITE_LINK", `${link}1`);
    telegram("left");
    expect(await groupInviteLink(member)).toBe(`${link}1`);
    for (const change of [{ isBanned: true }, { memberStatus: "pending" as const }, { idCheckStatus: "submitted" as const },
      { communityActivationRequired: true, communityActivatedAt: null }]) expect(await groupInviteLink({ ...member, ...change })).toBeNull();
    for (const status of ["member", "administrator", "kicked"]) {
      telegram(status);
      expect(await groupInviteLink(member)).toBeNull();
    }
  });

  it("stays hidden unless Telegram confirms that people have to ask first", async () => {
    vi.stubEnv("TELEGRAM_GROUP_INVITE_LINK", "");
    telegram("left");
    expect(await groupInviteLink(member)).toBeNull();
    vi.stubEnv("TELEGRAM_GROUP_INVITE_LINK", `${link}2`);
    for (const answer of [{ creates_join_request: false }, { creates_join_request: true, is_revoked: true },
      new TelegramError("editChatInviteLink", "Bad Request: INVITE_HASH_EXPIRED", 400)]) {
      telegram("left", answer);
      expect(await groupInviteLink(member)).toBeNull();
    }
    telegram("left", new TelegramError("editChatInviteLink", "Bad Request: CHAT_NOT_MODIFIED", 400));
    expect(await groupInviteLink(member)).toBe(`${link}2`);
  });
});
