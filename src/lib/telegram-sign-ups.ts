import { getSql } from "@/db";
import { hqTestOrigin } from "./hq-policy.mjs";
import { isHostedStaging } from "./membership-contract";

/**
 * HQ's "Telegram sign-ups" page: delete a tester so they can sign up again from the start.
 * Staging and the isolated local HQ only. In production, members are deleted from
 * their member record, with a reason and a recent two-step sign-in.
 */
export function telegramSignUpsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  if (env.VERCEL_ENV === "production" || env.APP_ENV === "production") return false;
  return isHostedStaging(env) || Boolean(hqTestOrigin(env));
}

export interface TelegramSignUp {
  id: string;
  name: string | null;
  contact: string | null;
  status: string;
  /** Text once Drizzle has touched the shared connection, so parse it before use. */
  createdAt: string | Date;
  homes: number;
  searches: number;
}

/**
 * People who signed up themselves. Seeded sample profiles have no login of their own, so they
 * couldn't come back after being deleted, and HQ staff are protected: neither is listed.
 */
export async function listTelegramSignUps(): Promise<TelegramSignUp[]> {
  return getSql()<TelegramSignUp[]>`
    SELECT u.id, u.name, coalesce(u.telegram_handle, u.account_email) AS contact,
      CASE WHEN u.is_banned THEN 'Suspended'
           WHEN u.community_activated_at IS NOT NULL THEN 'Active'
           WHEN u.member_status = 'member' THEN 'Approved'
           WHEN u.member_status = 'rejected' THEN 'Rejected'
           WHEN u.join_requested_at IS NOT NULL THEN 'Applied'
           ELSE 'Signing up' END AS status,
      u.created_at AS "createdAt",
      (SELECT count(*)::int FROM listings l WHERE l.host_id = u.id) AS homes,
      (SELECT count(*)::int FROM housing_requests r WHERE r.seeker_id = u.id) AS searches
    FROM users u
    WHERE EXISTS (SELECT 1 FROM accounts a WHERE a.user_id = u.id)
      AND NOT u.is_admin
      AND NOT EXISTS (SELECT 1 FROM hq_accounts h WHERE h.user_id = u.id)
    ORDER BY u.created_at DESC, u.id`;
}
