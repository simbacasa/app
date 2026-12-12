import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { siteUrl } from "./bot";
import { claimInvitationNotice, currentInvitationNotice, pendingInvitationNotices, releaseInvitationNotice } from "./invites";
import { botCall, isBlockedByUser, isBotConfigured, TelegramError } from "./telegram-api";

/**
 * Telegram is a wake-up channel. The notification and its profile action are
 * rendered on the authenticated invitation page from currently visible records.
 * A Telegram chat can outlive a member's account, so it receives no subject data.
 */
export async function sendInvitationNotices(limit = 100) {
  const result = { sent: 0, retry: 0, uncertain: 0 };
  if (!isBotConfigured()) return result;
  for (const { id } of await pendingInvitationNotices(limit)) {
    const claimedAt = new Date();
    if (!await claimInvitationNotice(id, claimedAt)) continue;
    const invitation = await currentInvitationNotice(id);
    if (!invitation?.telegramId) {
      await releaseInvitationNotice(id, claimedAt);
      continue;
    }

    try {
      await botCall("sendMessage", {
        chat_id: invitation.telegramId,
        text: "You have a new invitation update on SimbaCasa.",
        link_preview_options: { is_disabled: true },
        reply_markup: { inline_keyboard: [[{ text: "Open invitations", url: siteUrl("/invite") }]] },
      });
      result.sent++;
    } catch (error) {
      if (isBlockedByUser(error)) {
        await getDb().update(users).set({ botDmStatus: "blocked" })
          .where(eq(users.id, invitation.inviterId));
        await releaseInvitationNotice(id, claimedAt);
        result.retry++;
      } else if (error instanceof TelegramError && error.code === 429) {
        await releaseInvitationNotice(id, claimedAt);
        result.retry++;
        break;
      } else {
        // Telegram cannot deduplicate an ambiguous send, so keep its claim.
        result.uncertain++;
      }
    }
  }
  return result;
}
