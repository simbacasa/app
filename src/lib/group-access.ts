import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { botCall, isBotConfigured } from "./telegram-api";

/** What the HQ log says about someone's place in the Telegram group. The newest entry is what applies. */
const BLOCKED = "telegram-group-blocked";
const UNBLOCKED = "telegram-group-unblocked";
const NEEDS_REVIEW = "telegram-group-needs-review";
/** The account is gone, so nothing can try again. The log can't say who it was either: HQ says so when it deletes them. */
const BY_HAND = "telegram-group-remove-by-hand";

const log = (actor: string, action: string, target: string | null) =>
  getDb().execute(sql`INSERT INTO hq_audit (actor_id, action, target) VALUES (${actor}, ${action}, ${target})`);

/** Blocking also takes them out. The block has to be lifted before they can ask to join again. */
async function setBlocked(telegramId: number, blocked: boolean) {
  const member = { chat_id: process.env.TELEGRAM_GROUP_ID, user_id: telegramId };
  await (blocked ? botCall("banChatMember", member) : botCall("unbanChatMember", { ...member, only_if_banned: true }));
}

/**
 * Suspended and removed members leave the group and can't come back until HQ lets them back in
 * (Boris, 27 Dec 2026). The bot needs the right to ban users in the group. Never throws: whatever
 * Telegram refuses is noted in the HQ log and tried again by the daily job.
 */
export async function syncGroupAccess(userId: string, actor: string, noteFailure = true): Promise<boolean> {
  if (!isBotConfigured() || !process.env.TELEGRAM_GROUP_ID) return false;
  try {
    const [person] = await getDb().select({ telegramId: users.telegramId, banned: users.isBanned })
      .from(users).where(eq(users.id, userId));
    if (!person?.telegramId) return false;
    await setBlocked(person.telegramId, person.banned);
    await log(actor, person.banned ? BLOCKED : UNBLOCKED, userId);
    return true;
  } catch (error) {
    console.warn("Could not update someone's place in the group:", error instanceof Error ? error.message : error);
    if (noteFailure) await log(actor, NEEDS_REVIEW, userId).catch(() => undefined);
    return false;
  }
}

/**
 * HQ deleted this account: they leave the group, without a lasting block, because we no longer know who they are.
 * False means someone has to take them out by hand.
 */
export async function leaveGroup(telegramId: number, actor: string): Promise<boolean> {
  if (!isBotConfigured() || !process.env.TELEGRAM_GROUP_ID) return true;
  try {
    await setBlocked(telegramId, true);
    await setBlocked(telegramId, false);
    return true;
  } catch (error) {
    console.warn("Could not take a deleted member out of the group:", error instanceof Error ? error.message : error);
    await log(actor, BY_HAND, null).catch(() => undefined);
    return false;
  }
}

/** Daily (cron): everyone whose place in the group doesn't match their account yet. */
export async function retryGroupAccess() {
  if (!isBotConfigured() || !process.env.TELEGRAM_GROUP_ID) return 0;
  const due = await getDb().execute<{ id: string }>(sql`
    SELECT u.id FROM users u
    LEFT JOIN LATERAL (SELECT action FROM hq_audit WHERE target = u.id AND action IN (${BLOCKED}, ${UNBLOCKED})
      ORDER BY id DESC LIMIT 1) latest ON true
    WHERE u.telegram_id IS NOT NULL AND u.is_banned IS DISTINCT FROM (coalesce(latest.action, ${UNBLOCKED}) = ${BLOCKED})`);
  let done = 0;
  for (const { id } of due) if (await syncGroupAccess(id, "daily-job", false)) done++;
  return done;
}
