import { beforeEach, expect, it, vi } from "vitest";
import { botCall, TelegramError } from "../telegram-api";
import { normaliseTelegramUsername, publishingTelegramErrorResponse, refreshTelegramUsername, requirePublishingTelegram } from "../telegram-username";
import type { getDb } from "@/db";

vi.mock("../telegram-api", async importOriginal => ({
  ...await importOriginal<typeof import("../telegram-api")>(),
  isBotConfigured: () => true,
  botCall: vi.fn(),
}));

const lookup = vi.mocked(botCall);
const user = { id: "member", telegramId: 123456, telegramHandle: "@old_handle" };
const returning = vi.fn();
const changes = vi.fn();
const update = { update: () => ({ set: (value: unknown) => {
  changes(value);
  return { where: () => ({ returning }) };
} }) } as unknown as Pick<ReturnType<typeof getDb>, "update">;

beforeEach(() => {
  lookup.mockReset();
  returning.mockReset().mockResolvedValue([{ id: user.id }]);
  changes.mockClear();
});

it("accepts only Telegram username characters and supported lengths", () => {
  expect(normaliseTelegramUsername("@new_handle")).toBe("@new_handle");
  expect(normaliseTelegramUsername("https://t.me/handle")).toBeNull();
  expect(normaliseTelegramUsername("@ ")).toBeNull();
});

it("verifies and updates a changed username on the existing numeric account", async () => {
  lookup.mockResolvedValue({ id: user.telegramId, type: "private", username: "new_handle" });
  expect(await refreshTelegramUsername(user, update)).toEqual({ status: "verified", handle: "@new_handle" });
  expect(lookup).toHaveBeenCalledWith("getChat", { chat_id: user.telegramId });
  expect(changes).toHaveBeenCalledWith(expect.objectContaining({ telegramHandle: "@new_handle" }));
});

it("clears a removed username and prevents a new publication", async () => {
  lookup.mockResolvedValue({ id: user.telegramId, type: "private" });
  const result = await requirePublishingTelegram(user, update).catch(publishingTelegramErrorResponse);
  expect(result?.status).toBe(403);
  expect(await result?.json()).toMatchObject({ needsTelegramUsername: "missing" });
  expect(changes).toHaveBeenCalledWith(expect.objectContaining({ telegramHandle: null }));
});

it("does not accept a mismatched identity or return the stale username on failure", async () => {
  lookup.mockResolvedValueOnce({ id: 987654, type: "private", username: "new_handle" });
  expect(await refreshTelegramUsername(user, update)).toEqual({ status: "unavailable" });
  lookup.mockRejectedValueOnce(new Error("network timeout"));
  expect(await refreshTelegramUsername(user, update)).toEqual({ status: "unavailable" });
  expect(changes).not.toHaveBeenCalled();
});

it("publishes with the username saved at sign-in when Telegram can't confirm it", async () => {
  lookup.mockRejectedValue(new TelegramError("getChat", "chat not found", 400));
  await expect(requirePublishingTelegram(user, update)).resolves.toBeUndefined();
  const result = await requirePublishingTelegram({ ...user, telegramHandle: null }, update).catch(publishingTelegramErrorResponse);
  expect(result?.status).toBe(503);
  expect(await result?.json()).toMatchObject({ needsTelegramUsername: "unavailable" });
  expect(changes).not.toHaveBeenCalled();
});

it("can use the same numeric member in the configured group when the bot cannot see the private chat", async () => {
  vi.stubEnv("TELEGRAM_GROUP_ID", "-123456789");
  try {
    lookup.mockRejectedValueOnce(new TelegramError("getChat", "chat not found", 400))
      .mockResolvedValueOnce({ user: { id: user.telegramId, username: "old_handle" } });
    expect(await refreshTelegramUsername(user, update)).toEqual({ status: "verified", handle: "@old_handle" });
    expect(lookup).toHaveBeenLastCalledWith("getChatMember", { chat_id: "-123456789", user_id: user.telegramId });
    expect(changes).not.toHaveBeenCalled();
  } finally { vi.unstubAllEnvs(); }
});
