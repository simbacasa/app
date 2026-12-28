import { and, eq, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { telegramPosts } from "@/db/schema";
import { syncListingPost, syncSearchPost } from "./bot";
import { offerTarget, resolveUnknownPost, type PostKey } from "./telegram-posts";

export type PostCheckResult = "in-group" | "posted" | "taken-down" | "wrong-link" | "other-post" | "changed" | "no-answer" | "unavailable";

const find = (key: PostKey) => getDb().select().from(telegramPosts).where(eq(telegramPosts.postKey, key)).limit(1);

/** The group and message number in a link copied from Telegram. A public group's link has its name instead of its number. */
export function messageFromLink(link: string) {
  const [, group, message] = /^(?:https?:\/\/)?t\.me\/(?:c\/(\d+)|[A-Za-z]\w+)\/(?:\d+\/)?(\d+)(?:\?\S*)?$/.exec(link.trim()) ?? [];
  const messageId = Number(message);
  return message && Number.isSafeInteger(messageId) && messageId > 0 ? { chatId: group ? `-100${group}` : null, messageId } : null;
}

/**
 * Someone from the team looked in the group. With a link the post is there, and we keep its message
 * number so later edits and taking it down reach it. Without one it isn't there, and it is posted now.
 */
export async function settleTelegramPost(key: string, link: string | null): Promise<PostCheckResult> {
  const [, kind, id] = /^(offer|search):(\d{1,9})(?::swap)?$/.exec(key) ?? [];
  if (!kind) return "changed";
  const target = offerTarget();
  if (!target) return "unavailable";
  const postKey = key as PostKey;
  const [post] = await find(postKey);
  if (!post || (post.state !== "unknown" && post.state !== "failed")) return "changed";

  let messageId: number | null = null;
  if (link !== null) {
    const message = messageFromLink(link);
    const chatId = post.chatId ?? target.chatId;
    if (!message || (message.chatId && message.chatId !== chatId)) return "wrong-link";
    messageId = message.messageId;
    // Taking over another post's message would overwrite it.
    const [taken] = await getDb().select({ key: telegramPosts.postKey }).from(telegramPosts)
      .where(and(eq(telegramPosts.messageId, messageId), eq(telegramPosts.chatId, chatId), ne(telegramPosts.postKey, postKey))).limit(1);
    if (taken) return "other-post";
  }
  if (!await resolveUnknownPost(postKey, messageId)) return "changed";
  await (kind === "offer" ? syncListingPost : syncSearchPost)(Number(id));

  const [now] = await find(postKey);
  if (now?.state === "removed") return "taken-down";
  if (now?.state !== "sent") return "no-answer";
  if (messageId === null || now.messageId !== messageId) return "posted";
  if (!now.contentHash) {
    // Telegram didn't confirm the message is ours, so don't keep a number we might later delete.
    await getDb().update(telegramPosts).set({ state: "unknown", messageId: null })
      .where(and(eq(telegramPosts.postKey, postKey), eq(telegramPosts.messageId, messageId)));
    return "no-answer";
  }
  return "in-group";
}
