import type { User } from "@/db/schema";
import { botCall, isBotConfigured, TelegramError } from "./telegram-api";
import { isDevSignInEnabled } from "./dev-sign-in";

type CommunityStatus = "member" | "outside" | "unavailable";

export async function telegramCommunityStatus(user: Pick<User, "id" | "email" | "telegramId">): Promise<CommunityStatus> {
  // Seeded Gil lets both protected testing environments exercise the launch path.
  if (isDevSignInEnabled() && user.id === "u_gil" && user.email === "u_gil@users.telegram.invalid") return "member";
  const group = process.env.TELEGRAM_GROUP_ID;
  if (!group || !isBotConfigured() || !user.telegramId) return "unavailable";

  try {
    const result = await botCall<{ status: string; is_member?: boolean }>("getChatMember", {
      chat_id: group, user_id: user.telegramId,
    });
    switch (result.status) {
      case "creator":
      case "administrator":
      case "member":
        return "member";
      case "restricted":
        return result.is_member ? "member" : "outside";
      case "left":
      case "kicked":
        return "outside";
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
