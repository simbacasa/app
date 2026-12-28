import type { User } from "@/db/schema";
import { botCall, isBotConfigured, TelegramError } from "./telegram-api";
import { isDevSignInEnabled } from "./dev-sign-in";
import { onboardingReady } from "./onboarding-progress";

type CommunityStatus = "member" | "outside" | "unavailable";

const checkedBotGroups = new Map<string, number>();

async function botCanVerifyGroup(group: string): Promise<boolean> {
  const cachedUntil = checkedBotGroups.get(group);
  if (cachedUntil && cachedUntil > Date.now()) return true;
  const bot = await botCall<{ id: number }>("getMe", {});
  const membership = await botCall<{ status: string }>("getChatMember", { chat_id: group, user_id: bot.id });
  if (membership.status !== "administrator" && membership.status !== "creator") return false;
  checkedBotGroups.set(group, Date.now() + 5 * 60_000);
  return true;
}

export async function telegramCommunityStatus(user: Pick<User, "id" | "email" | "telegramId">): Promise<CommunityStatus> {
  // Seeded Gil lets both protected testing environments exercise the launch path.
  if (isDevSignInEnabled() && user.id === "u_gil" && user.email === "u_gil@users.telegram.invalid") return "member";
  const place = await placeInGroup(user.telegramId);
  return place === "removed" ? "outside" : place;
}

/** Like the status above, but tells people who were taken out of the group apart from those who aren't in it. */
async function placeInGroup(telegramId: number | null): Promise<CommunityStatus | "removed"> {
  const group = process.env.TELEGRAM_GROUP_ID;
  if (!group || !isBotConfigured() || !telegramId) return "unavailable";

  try {
    if (!await botCanVerifyGroup(group)) return "unavailable";
    const result = await botCall<{ status: string; is_member?: boolean }>("getChatMember", {
      chat_id: group, user_id: telegramId,
    });
    switch (result.status) {
      case "creator":
      case "administrator":
      case "member":
        return "member";
      case "restricted":
        return result.is_member ? "member" : "outside";
      case "left":
        return "outside";
      case "kicked":
        return "removed";
      default:
        return "unavailable";
    }
  } catch (error) {
    // Telegram answers this for someone who was never in the group (the bot
    // has never seen them): that's "not in the group", not a failed check.
    if (error instanceof TelegramError && /PARTICIPANT_ID_INVALID|user not found/i.test(error.description)) {
      return "outside";
    }
    return "unavailable";
  }
}

const checkedLinks = new Map<string, number>();

/**
 * Whether Telegram makes everyone who opens this link ask first. Telegram can't look a link up, so we
 * set the rule again, which only works for a link our own bot made for this group.
 */
async function linkAsksFirst(link: string): Promise<boolean> {
  const cachedUntil = checkedLinks.get(link);
  if (cachedUntil && cachedUntil > Date.now()) return true;
  const result = await botCall<{ creates_join_request?: boolean; is_revoked?: boolean }>("editChatInviteLink", {
    chat_id: process.env.TELEGRAM_GROUP_ID, invite_link: link, name: "SimbaCasa members", creates_join_request: true,
  }).catch(error => {
    // Nothing to change means the rule is already set.
    if (error instanceof TelegramError && /not.modified/i.test(error.description)) return { creates_join_request: true, is_revoked: false };
    throw error;
  });
  if (result.creates_join_request !== true || result.is_revoked) return false;
  checkedLinks.set(link, Date.now() + 60 * 60_000);
  return true;
}

/**
 * The link to our Telegram group, for members who finished joining and aren't in it. A bot can't add
 * people itself, so they ask to join and the bot lets them in (handleUpdate in bot.ts). Null for
 * everyone else, for people who were taken out, and whenever we aren't sure about the link.
 */
export async function groupInviteLink(user: Parameters<typeof onboardingReady>[0] & Pick<User, "telegramId">): Promise<string | null> {
  const link = process.env.TELEGRAM_GROUP_INVITE_LINK?.trim();
  if (!link || !onboardingReady(user) || await placeInGroup(user.telegramId) !== "outside") return null;
  try {
    if (await linkAsksFirst(link)) return link;
    console.warn("The Telegram group link doesn't ask first, so nobody sees it.");
  } catch (error) {
    console.warn("Could not check the Telegram group link:", error instanceof Error ? error.message : error);
  }
  return null;
}
