import { onboardingReady } from "./onboarding-progress";
import { homeTypeCopy } from "@/lib/home-type-copy";
import { telegramMandatoryCosts } from "./utilities";
import { formatRequestedPeriods, requestPeriods } from "./request-periods";
import { liveOfferFilter } from "./post-discovery";
import { hasActiveMembership } from "./publishing-rights";
/**
 * The SimbaCasa bot, over the Telegram Bot API.
 *
 * What it does, as agreed for launch:
 *  - Messages people privately: the welcome when an admin approves them, the
 *    result of their ID check. (Allowed because they ticked "allow messages"
 *    when signing in: the telegram:bot_access scope.)
 *  - Lets approved members into the group: the group's invite link only
 *    creates a join request, and the bot approves it if that Telegram account
 *    is an approved member here.
 *  - Posts each published place in the group's Listings topic, with a link,
 *    never the host's name or username, and takes the post down when the
 *    place is taken, archived, expired or removed.
 *
 * It never replies in the group and doesn't read its messages.
 *
 * Without TELEGRAM_BOT_TOKEN every call is skipped, so the site works the
 * same locally and before the bot exists.
 */
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { botNotices, listings, reviews, stayFeedback, stays, users } from "@/db/schema";
import { staysDueForReviewRequest, markReviewRequested } from "./stays";
import { getListing } from "./listings";
import type { Executor } from "./post-limits";
import { isOwnPublishedListing } from "./swap";
import { getActiveMemberSearch, REQUEST_ROOM_LABEL } from "./requests";
import { formatAllRates, formatRate } from "./pricing";
import { formatRange, todayInBerlin } from "./dates";
import { areaOf } from "./visibility";
import { reviewsEnabled } from "./pilot-flags";
import { botCall, isBotConfigured } from "./telegram-api";
import {
  syncTelegramPost, removeTelegramPost, offerKey, searchKey, swapKey, offerTarget, searchTarget,
  inactiveSearchPosts, offersWithExpiredPeriods, postsNeedingAttention, postsWithDeferredEdits, type PostTarget,
} from "./telegram-posts";
import { longestStay, swapTopicId, topicFor, topicId, type Place } from "./telegram-topics";

export { botCall, isBotConfigured };

export function siteUrl(path = ""): string {
  return (process.env.BETTER_AUTH_URL ?? "http://localhost:4000").replace(/\/$/, "") + path;
}

/** The group: its numeric chat id, e.g. -1001234567890. */
function groupId(): string | null {
  return process.env.TELEGRAM_GROUP_ID || null;
}

/**
 * Bot calls made as a side effect of something else (approving someone,
 * saving a listing). They must never make that fail: log and carry on.
 */
async function quietly(what: string, fn: () => Promise<unknown>): Promise<void> {
  if (!isBotConfigured()) return;
  try {
    await fn();
  } catch (error) {
    console.warn(`Bot: couldn't ${what}:`, error instanceof Error ? error.message : error);
  }
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

async function telegramIdOf(userId: string): Promise<number | null> {
  const [row] = await getDb().select({ telegramId: users.telegramId })
    .from(users).where(eq(users.id, userId)).limit(1);
  return row?.telegramId ?? null;
}

async function dm(userId: string, html: string) {
  const chatId = await telegramIdOf(userId);
  if (!chatId) return;
  await botCall("sendMessage", {
    chat_id: chatId, text: html, parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
  });
}

/* ---------------------------------------------------------------- joining */

async function sendAdmissionWelcome(userId: string): Promise<boolean> {
  const db = getDb();
  const [person] = await db.select().from(users).where(eq(users.id, userId));
  if (!person || !onboardingReady(person)) return false;
  if (!isBotConfigured() || !person.telegramId) return true;
  const noticeKey = "community-admission-welcome";
  const [claim] = await db.insert(botNotices)
    .values({ userId, noticeKey, outcome: "sending", createdAt: new Date() })
    .onConflictDoNothing().returning({ userId: botNotices.userId });
  if (!claim) return true;
  // Telegram has no idempotency key. Retain the claim if delivery is ambiguous.
  await botCall("sendMessage", {
    chat_id: person.telegramId,
    text: "<b>You're part of the pride! 🦁</b>\n\nWelcome to SimbaCasa. Come on in and make yourself at home.",
    parse_mode: "HTML",
    reply_markup: { inline_keyboard: [[{ text: "Enter SimbaCasa ›", url: siteUrl("/sign-in?next=%2F") }]] },
  });
  await db.update(botNotices).set({ outcome: "sent" })
    .where(and(eq(botNotices.userId, userId), eq(botNotices.noticeKey, noticeKey)));
  return true;
}

export async function onMemberApproved(userId: string) {
  await quietly("send the approval update", async () => {
    if (await sendAdmissionWelcome(userId)) return;
    const invite = process.env.TELEGRAM_GROUP_INVITE_LINK;
    await dm(userId, [
      `Your community application has been approved. Continue setting up your account: ${siteUrl("/join")}`,
      ...(invite ? ["", `Join the group here: ${invite}`, "The bot will let you in."] : []),
    ].join("\n"));
  });
  await approveWaitingGroupRequest(userId);
}

async function approveWaitingGroupRequest(userId: string) {
  // They may have asked to join the group before being approved here.
  await quietly("approve a waiting group join request", async () => {
    const chatId = await telegramIdOf(userId);
    const group = groupId();
    if (chatId && group) await botCall("approveChatJoinRequest", { chat_id: group, user_id: chatId });
  });
}

export async function onMemberRejected(userId: string) {
  await quietly("decline a waiting group join request", async () => {
    const chatId = await telegramIdOf(userId);
    const group = groupId();
    if (chatId && group) await botCall("declineChatJoinRequest", { chat_id: group, user_id: chatId });
  });
}

export async function onIdChecked(userId: string, decision: "verified" | "rejected") {
  await quietly("send the ID check result", async () => {
    if (decision === "verified") {
      if (!await sendAdmissionWelcome(userId)) await dm(userId, "We've checked your identity. We'll let you know when your community application has been reviewed.");
    } else {
      await dm(userId, `<b>Could you try those photos again?</b>\nWe couldn’t confirm your identity from the photos you sent.\n\nSend new photos: ${siteUrl("/verify")}`);
    }
  });
  if (decision === "verified") await approveWaitingGroupRequest(userId);
}

/* ---------------------------------------------------------- stays, reviews */

async function needsMembershipInvite(userId: string): Promise<boolean> {
  return !(await hasActiveMembership(getDb(), userId, new Date()));
}

async function nameOf(userId: string): Promise<string> {
  const [row] = await getDb().select({ name: users.name, handle: users.telegramHandle })
    .from(users).where(eq(users.id, userId)).limit(1);
  return row?.name ?? row?.handle ?? "Your host"; // handles are stored with their @
}

/** A host marked a place taken with a member staying: tell the guest. */
export async function onStayRecorded(stayId: number, periods?: readonly { startDay: number; endDay: number }[]) {
  await quietly("tell the guest about their stay", async () => {
    const [stay] = await getDb().select().from(stays).where(eq(stays.id, stayId)).limit(1);
    if (!stay?.guestId) return;
    const dates = periods?.map(({ startDay, endDay }) => formatRange(startDay, endDay)).join(" · ")
      ?? (stay.startsOn !== null && stay.endsOn !== null ? formatRange(stay.startsOn, stay.endsOn) : null);
    const lines = [
      dates
        ? `${escapeHtml(await nameOf(stay.hostId))} marked ${escapeHtml(dates)} as taken at <b>${escapeHtml(stay.listingTitle)}</b>, with you staying.`
        : `${escapeHtml(await nameOf(stay.hostId))} marked <b>${escapeHtml(stay.listingTitle)}</b> as taken, with you staying.`,
      ...(reviewsEnabled() ? ["After your stay, you'll be asked to write a short review of each other."] : []),
    ];
    if (await needsMembershipInvite(stay.guestId)) {
      lines.push("", "You found a home! Help us make more connections like yours possible.", `Choose your contribution: ${siteUrl("/membership")}`);
    }
    await dm(stay.guestId, lines.join("\n"));
  });
}

/**
 * Daily (cron): stays that ended yesterday or earlier, where nobody's been
 * asked yet: ask host and guest to review each other. Only marked as asked
 * once the bot can actually send, so nothing is skipped while it's off.
 */
export async function sendReviewRequests(): Promise<number> {
  // Reviews are off during the pilot (REVIEWS_ENABLED): nobody is asked.
  if (!isBotConfigured() || !reviewsEnabled()) return 0;
  const due = await staysDueForReviewRequest();
  for (const stay of due) {
    const link = siteUrl(`/stays/${stay.id}/review`);
    const text = `How was it? Write a short review of your stay at <b>${escapeHtml(stay.listingTitle)}</b>: ${link}`;
    await quietly("ask the host for a review", () => dm(stay.hostId, text));
    if (stay.guestId) await quietly("ask the guest for a review", () => dm(stay.guestId!, text));
    await markReviewRequested(stay.id);
  }
  return due.length;
}

/**
 * A review was written: tell the person it's about. If they aren't a member
 * (agreed plan: "review received by a non-member"), alert the admins too.
 */
export async function onReviewWritten(reviewId: number) {
  if (!reviewsEnabled()) return;
  await quietly("tell someone about their review", async () => {
    const [review] = await getDb().select().from(reviews).where(eq(reviews.id, reviewId)).limit(1);
    if (!review) return;
    await dm(review.subjectId, `${escapeHtml(await nameOf(review.authorId))} wrote a review of you: ${siteUrl(`/members/${review.subjectId}`)}`);
    const [subject] = await getDb().select({ memberStatus: users.memberStatus }).from(users)
      .where(eq(users.id, review.subjectId)).limit(1);
    if (subject && subject.memberStatus !== "member") {
      const admins = await getDb().select({ id: users.id }).from(users).where(eq(users.isAdmin, true));
      for (const a of admins) {
        await dm(a.id, `A non-member received a review: ${siteUrl(`/members/${review.subjectId}`)}`);
      }
    }
  });
}

/**
 * Someone answered "Something wasn't right" after a stay: tell the admins,
 * privately. The note itself stays on the site (/admin), not in Telegram.
 */
export async function onStayFeedbackFlagged(feedbackId: number) {
  await quietly("tell the admins about stay feedback", async () => {
    const [row] = await getDb()
      .select({ authorId: stayFeedback.authorId, role: stayFeedback.role, title: stays.listingTitle })
      .from(stayFeedback).innerJoin(stays, eq(stays.id, stayFeedback.stayId))
      .where(eq(stayFeedback.id, feedbackId)).limit(1);
    if (!row) return;
    const text = `${escapeHtml(await nameOf(row.authorId))} (${row.role}) said something wasn't right after a stay at <b>${escapeHtml(row.title)}</b>. Have a look: ${siteUrl(`/admin#feedback-${feedbackId}`)}`;
    const admins = await getDb().select({ id: users.id }).from(users).where(eq(users.isAdmin, true));
    for (const a of admins) await dm(a.id, text);
  });
}

/* ------------------------------------------------------------ the webhook */

export interface TelegramUpdate {
  update_id: number;
  message?: { chat: { id: number; type: string }; text?: string; from?: { id: number } };
  chat_join_request?: { chat: { id: number }; from: { id: number }; user_chat_id: number };
}

/** Handle one update Telegram sent to the webhook. */
export async function handleUpdate(update: TelegramUpdate) {
  const request = update.chat_join_request;
  if (request) {
    if (String(request.chat.id) !== groupId()) return;
    const [person] = await getDb()
      .select({ memberStatus: users.memberStatus, isBanned: users.isBanned })
      .from(users).where(eq(users.telegramId, request.from.id)).limit(1);
    if (person && person.memberStatus === "member" && !person.isBanned) {
      await botCall("approveChatJoinRequest", { chat_id: request.chat.id, user_id: request.from.id });
      return;
    }
    // Not approved (yet): leave the request waiting, and tell them how to get
    // in. Approving them on the site lets them in automatically.
    if (!person?.isBanned) {
      await botCall("sendMessage", {
        chat_id: request.user_chat_id, parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
        text: person
          ? `Thanks for asking to join the group. You can check your SimbaCasa application in Profile. Once we approve it, we’ll let you into the group.\n\n${siteUrl("/profile")}`
          : `Hi from SimbaCasa. Already part of our Telegram community? Sign in to apply. Otherwise, ask a member for their invite link to start.\n\n${siteUrl("/join")}`,
      });
    }
    return;
  }

  // Private messages: there's no conversation, just point to the site.
  const message = update.message;
  if (message && message.chat.type === "private") {
    // Pressing Start means the bot may write to them: remember it.
    if (message.from && message.text?.startsWith("/start")) {
      await getDb().update(users).set({ botDmStatus: "ok" }).where(eq(users.telegramId, message.from.id));
    }
    await botCall("sendMessage", {
      chat_id: message.chat.id,
      link_preview_options: { is_disabled: true },
      text: `Hi from SimbaCasa! We’ll use this chat for updates about your application and account.\n\nOpen SimbaCasa: ${siteUrl()}`,
    });
  }
}

/* -------------------------------------------------------- listing posts */

const ROOM = { whole_flat: homeTypeCopy.en.options.whole_flat, shared: homeTypeCopy.en.options.shared } as const;

export async function listingPostText(listingId: number, db: Executor): Promise<string | null> {
  const [live] = await db.select({ id: listings.id }).from(listings).innerJoin(users, eq(listings.hostId, users.id))
    .where(and(eq(listings.id, listingId), liveOfferFilter())).limit(1);
  if (!live) return null;
  const listing = await getListing(listingId, db);
  if (listing?.status !== "published") return null;
  const today = todayInBerlin();
  const blocks = listing.blocks.filter((block) => block.endDay > today);
  const when = blocks.length > 0
    ? blocks.slice(0, 3).map((b) => formatRange(b.startDay, b.endDay)).join(", ") + (blocks.length > 3 ? ", …" : "")
    : null;
  const costs = telegramMandatoryCosts(listing.mandatoryCosts);
  const tags = [listing.flintaOnly && "FLINTA only", listing.anmeldung && "Anmeldung", listing.petsAllowed && "Pets OK"]
    .filter(Boolean).join(" · ");
  return [
    `🏠 <b>${escapeHtml(listing.title)}</b>`,
    `${escapeHtml(areaOf(listing.address, listing.city, listing.neighbourhood))} · ${ROOM[listing.roomType]}`,
    escapeHtml(formatAllRates(listing, listing.currency)),
    ...(listing.utilityStatus === "included" ? ["Utilities included in rent"] : []),
    ...(listing.utilityStatus === "partly_included" ? ["Utilities partly included in rent"] : []),
    ...(listing.utilityStatus === "not_included" ? ["Utilities separate from rent"] : []),
    ...(costs ? [escapeHtml(costs)] : []),
    ...(when ? [`Free: ${escapeHtml(when)}`] : []),
    ...(tags ? [tags] : []),
    ...(listing.swapDestination ? [`🔁 Swap possible: ${escapeHtml(listing.swapDestination)}`] : []),
    "",
    siteUrl(`/listing/${listing.id}`),
  ].join("\n");
}

/**
 * Bring the group post in line with the listing: post it when it goes up,
 * update it when it's edited, take it down when it's no longer available.
 * Idempotent and safe to retry: see src/lib/telegram-posts.ts.
 */
export async function syncListingPost(listingId: number) {
  await quietly(`update the group post for listing ${listingId}`, async () => {
    const listing = await getListing(listingId);
    const text = (tx: Executor) => listingPostText(listingId, tx);
    const today = todayInBerlin();
    const nights = listing ? longestStay(listing.blocks.filter((block) => block.endDay > today)) : 0;
    const outcome = await syncTelegramPost(offerKey(listingId), text, placeTarget(listing, nights));
    if (outcome === "send_unknown" || outcome === "held_unknown" || outcome === "send_failed" || outcome === "edit_deferred") {
      console.warn(`Bot: group post for listing ${listingId}: ${outcome}`);
    }
    await syncSwapCopy(offerKey(listingId), Boolean(listing?.swapDestination), text);
  });
}

/** The group, in the topic for this place (or the single listings topic when topics aren't set up). */
function placeTarget(place: Place | null, nights: number): PostTarget | null {
  const group = offerTarget();
  if (!group || !place) return group;
  return { chatId: group.chatId, topicId: topicId(topicFor(place, nights)) };
}

/** A home swap's second post, in Home Swapping (decided 9 Dec 2026). Taken down when it's no longer a swap. */
async function syncSwapCopy(
  key: `offer:${number}` | `search:${number}`, isSwap: boolean, text: (tx: Executor) => Promise<string | null>,
) {
  const group = offerTarget();
  const topic = swapTopicId();
  if (!group) return;
  const swapping = isSwap && topic !== null;
  await syncTelegramPost(swapKey(key), swapping ? text : null, swapping ? { chatId: group.chatId, topicId: topic } : group);
}

/** Share only structured search details. The member-only page holds the note. */
export async function syncSearchPost(id: number) {
  await quietly(`update the group post for home search ${id}`, async () => {
    const found = await getActiveMemberSearch(id);
    const place = found && { country: found.country, city: found.city, lat: found.cityLat, lng: found.cityLng };
    const target = searchTarget() && placeTarget(place, found ? longestStay(requestPeriods(found).filter(period => period.endDay > todayInBerlin())) : 0);
    const text = async (tx: Executor) => {
      const search = await getActiveMemberSearch(id, tx);
      if (!search || !target) return null;
      const people = search.guests === 1 ? "1 person" : `${search.guests} people`;
      const budget = search.maxBudgetCents !== null && search.budgetPeriod
        ? formatRate(search.maxBudgetCents, search.budgetPeriod, search.currency) : null;
      const budgetNeedsReview = search.budgetPeriod === "total" &&
        (requestPeriods(search).length !== 1 || search.checkIn !== search.budgetStartDay || search.checkOut !== search.budgetEndDay);
      const swap = search.swapListingId !== null
        && await isOwnPublishedListing(search.swapListingId, search.seekerId, tx);
      return [
        `🔎 <b>Looking for a home in ${escapeHtml(search.city)}</b>`,
        `${REQUEST_ROOM_LABEL[search.roomType]} · ${people}`,
        `${formatRequestedPeriods(search)}${search.datesFlexible ? " · flexible dates" : ""}`,
        ...(budgetNeedsReview ? ["Total budget to be confirmed for these dates"] : budget ? [`Budget: up to ${escapeHtml(budget)}`] : []),
        ...(swap ? ["Swap possible"] : []),
        "",
        siteUrl(`/requests/${id}`),
      ].join("\n");
    };
    await syncTelegramPost(searchKey(id), text, target);
    const swap = found?.swapListingId != null && await isOwnPublishedListing(found.swapListingId, found.seekerId, getDb());
    await syncSwapCopy(searchKey(id), swap, text);
  });
}

/** For a listing that's about to be (or was just) deleted outright. */
export async function removeListingPost(listingId: number, legacyMessageId: number | null = null) {
  await quietly("take down a group post", async () => {
    await removeTelegramPost(offerKey(listingId), legacyMessageId);
    await removeTelegramPost(swapKey(offerKey(listingId)));
  });
}

/**
 * Daily (cron): retry group posts whose last attempt Telegram refused, and
 * edits that didn't go through. "unknown" sends are left for an admin: they
 * may already be in the group. Returns how many were retried and held.
 */
export async function retryTelegramPosts(): Promise<{ retried: number; heldUnknown: number }> {
  if (!isBotConfigured()) return { retried: 0, heldUnknown: 0 };
  const attention = await postsNeedingAttention();
  const deferred = await postsWithDeferredEdits();
  const inactive = searchTarget() ? await inactiveSearchPosts() : [];
  const expiredPeriods = searchTarget() ? await offersWithExpiredPeriods() : [];
  const keys = new Set([...attention.filter((p) => p.state === "failed"), ...deferred, ...inactive, ...expiredPeriods]
    .map((post) => post.postKey));
  let retried = 0;
  for (const key of keys) {
    const [kind, id] = key.split(":");
    if (kind === "offer") await syncListingPost(Number(id));
    else if (kind === "search" && searchTarget()) await syncSearchPost(Number(id));
    else continue;
    retried++;
  }
  const heldUnknown = attention.filter((p) => p.state === "unknown" || p.state === "pending").length;
  if (heldUnknown > 0) console.warn(`Bot: ${heldUnknown} group post(s) need an admin to check the group (state unknown).`);
  return { retried, heldUnknown };
}
