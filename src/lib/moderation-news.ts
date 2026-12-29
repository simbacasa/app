import type { PostKind } from "./post-limits";
import { isHidingReason, reasonForMember } from "./post-moderation-policy";
import { sendNewsEmail } from "./member-news";
import { directMessagePayload, sendDirect, type DirectCopy } from "./telegram-direct";
import type { EmailScenario } from "./transactional-email/render";

const paragraphs = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join("\n\n");
const contact = { button: "Contact us", path: "/contact" };

export type ModerationNews =
  | { kind: "suspended"; explanation?: string | null }
  | { kind: "accountRestored"; posts: number }
  | { kind: "postHidden"; post: PostKind; title?: string | null; reason: string; explanation?: string | null }
  | { kind: "postRestored"; post: PostKind; id: number; title?: string | null; online: boolean };

const postName = (post: PostKind, title?: string | null) => title ? `“${title}”` : post === "offer" ? "Your home offer" : "Your home search";

export function moderationCopy(news: ModerationNews): DirectCopy & { scenario: EmailScenario } {
  switch (news.kind) {
    case "suspended": return { scenario: "account-suspended", heading: "Your SimbaCasa account is suspended",
      body: paragraphs(news.explanation,
        "You can’t use the community for now and other members can’t see your posts.",
        "If you have questions or think this is a mistake, contact us."), ...contact };
    case "accountRestored": return { scenario: "account-restored", heading: "Good to have you back! 🦁",
      body: ["Your SimbaCasa account is open again.",
        news.posts === 1 ? "One of your posts is back online." : news.posts > 1 ? `${news.posts} of your posts are back online.` : ""].filter(Boolean).join(" "),
      button: "Open SimbaCasa", path: "/" };
    case "postHidden": return { scenario: "post-hidden", heading: "We’ve hidden your post",
      body: paragraphs(`${postName(news.post, news.title)} is hidden from other members for now.`,
        isHidingReason(news.reason) && news.reason !== "other" ? reasonForMember[news.reason] : news.explanation,
        "If you have questions or think this is a mistake, contact us."), ...contact };
    case "postRestored": return { scenario: "post-restored", heading: news.online ? "Your post is back! 🦁" : "Your post is no longer hidden 🦁",
      body: news.online ? `${postName(news.post, news.title)} is online again.`
        : `${postName(news.post, news.title)} is back in My Posts, just as it was before we hid it.`,
      button: "View my post", path: `${news.post === "offer" ? "/listing/" : "/requests/"}${news.id}` };
  }
}

/**
 * What the team decided about someone's account or post. A suspension goes by Telegram and email,
 * everything else by email only when Telegram can't reach them (Boris, 27 Dec 2026).
 * Says whether at least one message got through. Safe to repeat with the same key.
 */
export async function sendModerationNews(userId: string, noticeKey: string, news: ModerationNews): Promise<boolean> {
  const { scenario, ...copy } = moderationCopy(news);
  const suspended = news.kind === "suspended";
  const telegram = await sendDirect(userId, noticeKey, chatId => directMessagePayload(chatId, copy), { evenSuspended: suspended });
  if (telegram === "handled" && !suspended) return true;
  const emailed = await sendNewsEmail(userId, noticeKey, scenario, copy.body, copy.path);
  return emailed || telegram === "handled";
}
