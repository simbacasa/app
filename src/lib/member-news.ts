import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { sendAccountEmail } from "./billing-email";
import { siteUrl } from "./message-links";
import { sendCommunityMessage } from "./telegram-direct";
import { telegramCommunityCopy, type CommunityMessage } from "./telegram-community-copy";
import { communityEmailLanguage } from "./transactional-email/language";
import { emailCatalogue, type EmailScenario } from "./transactional-email/render";

const emailScenarios = {
  followup: "application-followup",
  identity: "identity-retry",
  rejected: "application-declined",
  invitationRequest: "invitation-request",
} as const satisfies Partial<Record<CommunityMessage, EmailScenario>>;

/** News a person has to hear: by Telegram, or by email when Telegram can't reach them. Safe to repeat with the same key. */
export async function sendMemberNews(userId: string, noticeKey: string, kind: keyof typeof emailScenarios) {
  if (await sendCommunityMessage(userId, noticeKey, kind) !== "unreachable") return;
  const [person] = await getDb().select({ email: users.accountEmail, verifiedAt: users.accountEmailVerifiedAt })
    .from(users).where(eq(users.id, userId));
  if (!person?.email || !person.verifiedAt) return;
  const scenario = emailScenarios[kind];
  const locale = communityEmailLanguage;
  const copy = emailCatalogue[scenario][locale];
  const actionUrl = copy.action ? siteUrl(telegramCommunityCopy(kind, false).path) : undefined;
  const key = `member-news:${createHash("sha256").update(`${userId}:${noticeKey}`).digest("hex")}`;
  await sendAccountEmail(key, person.email, copy.subject, [copy.intro, actionUrl].filter(Boolean).join("\n\n"),
    { scenario, locale, actionUrl });
}
