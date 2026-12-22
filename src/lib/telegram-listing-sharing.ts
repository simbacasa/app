import { illustratedOfferLabel } from "./sharing-illustration";
import { eq } from "drizzle-orm";
import { housingRequests, listings } from "@/db/schema";
import { isIsolatedTelegramBot } from "./telegram-api";
import { telegramListingAction, telegramListingCaption } from "./telegram-listing-preview";
import { contentHash, syncTelegramPost } from "./telegram-posts";

export function telegramListingSharingEnabled() {
  if (process.env.TELEGRAM_LISTING_SHARING_ENABLED !== "1" || process.env.VERCEL_ENV) return false;
  if (process.env.NODE_ENV === "test") return true;
  if (process.env.NODE_ENV !== "development" || ["staging", "production", "preview"].includes(process.env.APP_ENV ?? "")) return false;
  return [process.env.BETTER_AUTH_URL, process.env.DATABASE_URL].every(value => {
    try { return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(value ?? "").hostname); }
    catch { return false; }
  });
}

function testTarget() {
  if (!telegramListingSharingEnabled() || process.env.TELEGRAM_LISTING_TEST_DELIVERY !== "1" || !isIsolatedTelegramBot(process.env.TELEGRAM_LISTING_TEST_BOT_ID)) return null;
  const chatId = process.env.TELEGRAM_LISTING_TEST_CHAT_ID;
  const topic = process.env.TELEGRAM_LISTINGS_TOPIC_ID;
  if (!chatId || chatId !== process.env.TELEGRAM_GROUP_ID || !/^-100\d+$/.test(chatId) || !topic || !/^[1-9]\d*$/.test(topic)) return null;
  try {
    const origin = new URL(process.env.TELEGRAM_LISTING_TEST_ORIGIN ?? "");
    if (origin.protocol !== "https:" || origin.username || origin.password ||
        origin.hostname === "simbacasa.com" || origin.hostname.endsWith(".simbacasa.com")) return null;
    return { chatId, topicId: Number(topic), origin: origin.origin };
  } catch { return null; }
}

export async function syncTelegramListing(kind: "offer" | "search", id: number) {
  const target = testTarget();
  if (!target) return "skipped";
  const { loadSharedPost, sharedCoverKey } = await import("./shared-posts");
  const memberUrl = `${target.origin}${kind === "offer" ? "/listing" : "/requests"}/${id}`;
  // The canonical public share page supplies the existing branded landscape OG card.
  // Search OG cards use city artwork and never a member's picture.
  const shareUrl = `${target.origin}/share/${kind}/${id}`;
  return syncTelegramPost(`${kind}:${id}:listing`, async tx => {
    const [post] = kind === "offer"
      ? await tx.select({ optedIn: listings.shareOnTelegram }).from(listings).where(eq(listings.id, id))
      : await tx.select({ optedIn: housingRequests.shareOnTelegram }).from(housingRequests).where(eq(housingRequests.id, id));
    if (!post?.optedIn) return null;
    const shared = await loadSharedPost(kind, id, tx);
    if (!shared) return null;
    const caption = telegramListingCaption({ kind, title: shared.title, location: shared.city, dates: shared.dates, price: shared.price });
    const text = kind === "offer" && !shared.cover ? `${caption}\n${illustratedOfferLabel}` : caption;
    const cover = kind === "offer" ? await sharedCoverKey(id, tx) : null;
    const edition = contentHash(JSON.stringify([text, shared.place, shared.country, shared.type, shared.duration, shared.qualification, cover, shared.framing])).slice(0, 16);
    return { text, previewUrl: `${shareUrl}?v=${edition}` };
  }, target, { text: telegramListingAction(kind), url: memberUrl });
}
