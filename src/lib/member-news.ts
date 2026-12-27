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
  idPhotosExpired: "id-photos-expired",
  rejected: "application-declined",
  invitationRequest: "invitation-request",
} as const satisfies Partial<Record<CommunityMessage, EmailScenario>>;

/** News a person has to hear: by Telegram, or by email when Telegram can't reach them. Safe to repeat with the same key. */
export async function sendMemberNews(userId: string, noticeKey: string, kind: keyof typeof emailScenarios) {
  if (await sendCommunityMessage(userId, noticeKey, kind) !== "unreachable") return;
  const copy = telegramCommunityCopy(kind, false);
  const scenario = emailScenarios[kind];
  await sendNewsEmail(userId, noticeKey, scenario, emailCatalogue[scenario][communityEmailLanguage].intro, copy.path);
}

export const newsEmailKey = (userId: string, noticeKey: string) =>
  `member-news:${createHash("sha256").update(`${userId}:${noticeKey}`).digest("hex")}`;

/** One email per person and key, to a confirmed address only. Says whether it was accepted. */
export async function sendNewsEmail(userId: string, noticeKey: string, scenario: EmailScenario, text: string, path: string) {
  const [person] = await getDb().select({ email: users.accountEmail, verifiedAt: users.accountEmailVerifiedAt })
    .from(users).where(eq(users.id, userId));
  if (!person?.email || !person.verifiedAt) return false;
  const locale = communityEmailLanguage;
  const copy = emailCatalogue[scenario][locale];
  const actionUrl = copy.action ? siteUrl(path) : undefined;
  return sendAccountEmail(newsEmailKey(userId, noticeKey), person.email, copy.subject, [text, actionUrl].filter(Boolean).join("\n\n"),
    { scenario, locale, actionUrl });
}
