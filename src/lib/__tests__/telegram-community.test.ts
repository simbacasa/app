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
  const telegram = (status: string, made: object | Error = { invite_link: link, creates_join_request: true }) =>
    botCall.mockImplementation(async (method: string, payload: { user_id?: number }) => {
      if (method === "getMe") return { id: 456 };
      if (method !== "createChatInviteLink") return { status: payload?.user_id === 456 ? "administrator" : status };
      if (made instanceof Error) throw made;
      return made;
    });

  it("is only for finished members who aren't in the group and weren't taken out", async () => {
    vi.stubEnv("TELEGRAM_GROUP_ID", "-3001");
    telegram("left");
    expect(await groupInviteLink(member)).toBe(link);
    expect(await groupInviteLink(member)).toBe(link);
    expect(botCall.mock.calls.filter(([method]) => method === "createChatInviteLink")).toEqual([
      ["createChatInviteLink", { chat_id: "-3001", name: "SimbaCasa members", creates_join_request: true }]]);
    for (const change of [{ isBanned: true }, { memberStatus: "pending" as const }, { idCheckStatus: "submitted" as const },
      { communityActivationRequired: true, communityActivatedAt: null }]) expect(await groupInviteLink({ ...member, ...change })).toBeNull();
    for (const status of ["member", "administrator", "kicked"]) {
      telegram(status);
      expect(await groupInviteLink(member)).toBeNull();
    }
  });

  it("stays hidden when the bot can't make one that asks first", async () => {
    vi.stubEnv("TELEGRAM_GROUP_ID", "-3002");
    for (const answer of [{ invite_link: link, creates_join_request: false },
      new TelegramError("createChatInviteLink", "Bad Request: not enough rights to manage chat invite link", 400)]) {
      telegram("left", answer);
      expect(await groupInviteLink(member)).toBeNull();
    }
  });
});
