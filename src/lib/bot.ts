import { careLines } from "./property-details";
import { peopleWithExpiredIdPhotos } from "./id-check";
import { tellGuestAboutStay } from "./stay-news";
import { escapeHtml, siteUrl } from "./message-links";
export { escapeHtml, siteUrl } from "./message-links";
import { datesToAgree, datesToAgreeCopy, formatOpenEnded } from "./open-ended-availability";
import { formatAdvertisedPrice, swapOnlyCopy } from "@/lib/accommodation-cost";
import { communityEmailLanguage } from "./transactional-email/language";
import { emailCatalogue } from "./transactional-email/render";
import { directMessagePayload, englishCommunityMessage, sendCommunityMessage, sendDirect } from "./telegram-direct";
import { groupInviteLink } from "./telegram-community";
import { telegramCommunityCopy } from "./telegram-community-copy";
import { createHash } from "node:crypto";
import { dueEmailRetries, emailWaiting, sendAccountEmail } from "./billing-email";
import { sendMemberNews, sendNewsEmail } from "./member-news";
import { eligibleForActivation } from "./community-activation-policy";
import { approvedAwaitingEmail, onboardingReady } from "./onboarding-progress";
import { homeTypeCopy, publishedSearchHomeTypes } from "@/lib/home-type-copy";
import { telegramMandatoryCosts } from "./utilities";
import { liveOfferFilter } from "./post-discovery";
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
 *  - Posts each published home and search in the group's topic for its place,
 *    with a link, never the member's name or username, and takes the post
 *    down when it's taken, archived, expired or removed.
 *
 * It never replies in the group and doesn't read its messages.
 *
 * Without TELEGRAM_BOT_TOKEN every call is skipped, so the site works the
 * same locally and before the bot exists.
 */
import { and, eq, gt, isNotNull, isNull, or } from "drizzle-orm";
import { getDb } from "@/db";
import { botNotices, listings, reviews, stayFeedback, stays, users, type User } from "@/db/schema";
import { staysDueForReviewRequest, markReviewRequested } from "./stays";
import { getListing } from "./listings";
import type { Executor } from "./post-limits";
import { getActiveMemberSearch, type HousingRequest } from "./requests";
import { isOwnPublishedListing } from "./swap";
import { formatRate } from "./pricing";
import { formatRequestedPeriods, requestPeriods } from "./request-periods";
import { stayLengthEnd } from "./flexible-search";
import { longestStay, swapTopicId, topicFor, topicId, type Place } from "./telegram-topics";
import { formatRange, todayInBerlin } from "./dates";
import { reviewsEnabled } from "./pilot-flags";
import { botCall, chatPauseMs, isBotConfigured } from "./telegram-api";
import {
  syncTelegramPost, removeTelegramPost, offerKey, searchKey, swapKey, offerTarget, searchTarget,
  inactiveOfferPosts, inactiveSearchPosts, offersWithExpiredPeriods, postsNeedingAttention, postsWaitingForTelegram, postsWithDeferredEdits, type PostTarget,
} from "./telegram-posts";

export { botCall, isBotConfigured };

/** Administration lives only on HQ. Staff alerts link there, or carry no link if HQ isn't configured. */
function hqLink(path: string): string {
  const origin = process.env.HQ_ORIGIN?.replace(/\/$/, "");
  return origin ? `: ${origin}${path}` : " in SimbaCasa HQ.";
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

const readyToJoinPrefix = "ready-to-join:";

function readyToJoinKey(userId: string, approvedAt: Date) {
  return readyToJoinPrefix + createHash("sha256").update(userId).update(":").update(approvedAt.toISOString()).digest("hex");
}

async function sendReadyToJoinEmail(person: Pick<User, "id" | "accountEmail" | "communityApprovedAt">) {
  if (!person.accountEmail || !person.communityApprovedAt) return false;
  const locale = communityEmailLanguage;
  const copy = emailCatalogue["ready-to-join"][locale];
  const url = siteUrl("/join/activate");
  return sendAccountEmail(readyToJoinKey(person.id, person.communityApprovedAt), person.accountEmail, copy.subject,
    `${copy.intro}\n\n${url}`, { scenario: "ready-to-join", locale, actionUrl: url });
}

/** Send the ready-to-join emails the provider refused earlier, to people who still haven't joined. */
export async function sendWaitingReadyToJoinEmails(deadline: number) {
  const due = new Set((await dueEmailRetries(readyToJoinPrefix)).map(email => email.key));
  if (!due.size) return 0;
  const people = await getDb().select().from(users)
    .where(and(isNotNull(users.communityApprovedAt), isNull(users.communityActivatedAt), eq(users.isBanned, false)))
    .orderBy(users.communityApprovedAt);
  let sent = 0;
  for (const person of people) {
    if (Date.now() >= deadline) break;
    if (!eligibleForActivation(person)) continue;
    const key = readyToJoinKey(person.id, person.communityApprovedAt!);
    if (!due.has(key)) continue;
    if (await sendReadyToJoinEmail(person)) sent++;
    else if (await emailWaiting(key)) break; // Still over the limit, so the others would be refused too.
  }
  return sent;
}

/** The welcome, once, with the way into the group for members who aren't in it. By email if the bot can't write to them. */
async function welcomeMember(person: User) {
  const key = "community-admission-welcome";
  const [welcomed] = await getDb().select({ outcome: botNotices.outcome }).from(botNotices)
    .where(and(eq(botNotices.userId, person.id), eq(botNotices.noticeKey, key)));
  if (welcomed && welcomed.outcome !== "blocked") return;
  const groupLink = await groupInviteLink(person);
  if (!groupLink) return sendCommunityMessage(person.id, key, "welcome");
  const copy = { ...telegramCommunityCopy("welcomeToGroup", false), groupLink };
  const delivery = await sendDirect(person.id, key, chatId => directMessagePayload(chatId, copy),
    { sticker: process.env.TELEGRAM_WELCOME_STICKER_ID });
  if (delivery === "unreachable") {
    await sendNewsEmail(person.id, "telegram-group", "telegram-group",
      emailCatalogue["telegram-group"][communityEmailLanguage].intro, "/telegram-group");
  }
}

export async function onMemberApproved(userId: string) {
  try {
    const [person] = await getDb().select().from(users).where(eq(users.id, userId));
    if (!person) return;
    if (eligibleForActivation(person)) {
      const tasks: Promise<unknown>[] = [sendCommunityMessage(userId, "community-joining-request", "readyToJoin"), sendReadyToJoinEmail(person)];
      const deliveries = await Promise.allSettled(tasks);
      if (deliveries.some(result => result.status === "rejected")) console.warn("Ready-to-join delivery needs review.");
    } else if (approvedAwaitingEmail(person)) {
      await sendCommunityMessage(userId, "community-confirm-email", "confirmEmail");
    } else if (isBotConfigured() && onboardingReady(person)) {
      // First, so someone we just let in isn't invited as well.
      await approveWaitingGroupRequest(userId);
      await welcomeMember(person);
    }
  } catch {
    console.warn("Could not check the current onboarding notification state.");
  }
}

export async function onApplicationSubmitted(userId: string) {
  await sendCommunityMessage(userId, "community-application-submitted", "submitted");
}

export async function onApplicationFollowup(userId: string) {
  await quietly("send the application follow-up", async () => {
    const [person] = await getDb().select().from(users).where(eq(users.id, userId));
    if (person?.memberStatus !== "pending" || !person.applicationFollowupRequestedAt
      || person.applicationFollowupAnsweredAt) return;
    await sendMemberNews(userId, `community-followup:${person.applicationFollowupRequestedAt.toISOString()}`, "followup");
  });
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
  await sendMemberNews(userId, "community-application-rejected", "rejected");
  await quietly("decline a waiting group join request", async () => {
    const chatId = await telegramIdOf(userId);
    const group = groupId();
    if (chatId && group) await botCall("declineChatJoinRequest", { chat_id: group, user_id: chatId });
  });
}

export async function onIdChecked(userId: string, decision: "verified" | "rejected") {
  if (decision === "verified") return onMemberApproved(userId);
  await quietly("send the identity retry", async () => {
    const [person] = await getDb().select().from(users).where(eq(users.id, userId));
    if (person?.idCheckStatus !== "rejected" || !person.idCheckedAt) return;
    await sendMemberNews(userId, `identity-retry:${person.idCheckedAt.toISOString()}`, "identity");
  });
}

/**
 * Daily (cron): people whose ID photos were deleted unchecked, and news from the last week that
 * Telegram or the email provider was too busy to accept.
 * Each message has its own key, so anything already delivered is not sent again.
 */
export async function retryApplicationNews(now = new Date()) {
  const since = new Date(now.getTime() - 7 * 86_400_000);
  for (const { userId, noticeKey } of await peopleWithExpiredIdPhotos(since)) {
    await quietly("say the ID photos were deleted", () => sendMemberNews(userId, `${noticeKey}:message`, "idPhotosExpired"));
  }
  const people = await getDb().select().from(users).where(and(eq(users.isBanned, false), or(
    gt(users.applicationFollowupRequestedAt, since), gt(users.idCheckedAt, since), gt(users.reviewedAt, since),
    gt(users.communityApprovedAt, since), gt(users.communityActivatedAt, since))));
  const recent = (date: Date | null) => date !== null && date > since;
  for (const person of people) {
    if (person.memberStatus === "rejected") {
      if (recent(person.reviewedAt)) await sendMemberNews(person.id, "community-application-rejected", "rejected");
    } else if (person.idCheckStatus === "rejected") {
      if (recent(person.idCheckedAt)) await onIdChecked(person.id, "rejected");
    } else if (person.memberStatus === "pending") {
      if (recent(person.applicationFollowupRequestedAt)) await onApplicationFollowup(person.id);
    } else if (eligibleForActivation(person) || approvedAwaitingEmail(person)) {
      if (recent(person.communityApprovedAt)) await onMemberApproved(person.id);
    } else if (recent(person.communityActivatedAt) && onboardingReady(person)) {
      await welcomeMember(person);
    }
  }
}

export async function onCommunityActivated(userId: string) {
  await onMemberApproved(userId);
}

/* ---------------------------------------------------------- stays, reviews */

async function nameOf(userId: string): Promise<string> {
  const [row] = await getDb().select({ name: users.name, handle: users.telegramHandle })
    .from(users).where(eq(users.id, userId)).limit(1);
  return row?.name ?? row?.handle ?? "The member you connected with"; // handles are stored with their @
}

/** Notify both people once a successful stay is recorded. */
export async function onStayRecorded(stayId: number) {
  await quietly("share the successful connection", async () => {
    const [stay] = await getDb().select().from(stays).where(eq(stays.id, stayId)).limit(1);
    if (!stay?.guestId) return;
    await sendCommunityMessage(stay.hostId, `stay-host:${stayId}`, "connectedHost");
  });
  await tellGuestAboutStay(stayId);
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
    const text = `How was it? 🏠 Write a short review of your stay at <b>${escapeHtml(stay.listingTitle)}</b>: ${link}`;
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
    if (!review?.authorId) return;
    await dm(review.subjectId, `💬 ${escapeHtml(await nameOf(review.authorId))} wrote a review of you: ${siteUrl(`/members/${review.subjectId}`)}`);
    const [subject] = await getDb().select({ memberStatus: users.memberStatus }).from(users)
      .where(eq(users.id, review.subjectId)).limit(1);
    if (subject && subject.memberStatus !== "member") {
      const admins = await getDb().select({ id: users.id }).from(users).where(eq(users.isAdmin, true));
      for (const a of admins) {
        await dm(a.id, `👀 A non-member received a review. Have a look${hqLink(`/admin?member=${encodeURIComponent(review.subjectId)}`)}`);
      }
    }
  });
}

/**
 * Someone answered "Something wasn't right" after a stay: tell the admins,
 * privately. Who, where and what stays in SimbaCasa HQ: a Telegram message
 * would outlast the concern.
 */
export async function onStayFeedbackFlagged(feedbackId: number) {
  await quietly("tell the admins about stay feedback", async () => {
    const text = `🚩 A member said something wasn't right about a stay. Have a look${hqLink(`/admin?view=reports&supportTab=stays#feedback-${feedbackId}`)}`;
    const admins = await getDb().select({ id: users.id }).from(users).where(eq(users.isAdmin, true));
    for (const a of admins) await dm(a.id, text);
  });
}

/** A guest asked us to look at a stay the host didn't confirm. The details stay in SimbaCasa HQ. */
export async function onStayClaimForTeam() {
  await quietly("tell the admins about an unconfirmed stay", async () => {
    const admins = await getDb().select({ id: users.id }).from(users).where(eq(users.isAdmin, true));
    for (const a of admins) await dm(a.id, `👀 A guest asked us to look at a stay their host hasn't confirmed. Have a look${hqLink("/admin/operations?tab=connections")}`);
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
      .select()
      .from(users).where(eq(users.telegramId, request.from.id)).limit(1);
    if (person && onboardingReady(person)) {
      await botCall("approveChatJoinRequest", { chat_id: request.chat.id, user_id: request.from.id });
      return;
    }
    // Not approved (yet): leave the request waiting, and tell them how to get
    // in. Approving them on the site lets them in automatically.
    if (!person?.isBanned) {
      await botCall("sendMessage", {
        chat_id: request.user_chat_id, parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
        text: person?.memberStatus === "rejected"
          ? `Thanks for asking to join the group. It’s for SimbaCasa members, and we couldn’t approve your application. If you think that’s a mistake, contact us.\n\n${siteUrl("/contact")}`
          : person?.memberStatus === "member"
          ? `Thanks for asking to join the group. 👋 Your application is approved. Finish joining SimbaCasa and we’ll let you in.\n\n${siteUrl("/join")}`
          : person
          ? `Thanks for asking to join the group. 👋 You can check your SimbaCasa application in Profile. Once we approve it, we’ll let you into the group.\n\n${siteUrl("/profile")}`
          : `Hi from SimbaCasa. 🦁 To apply, ask a SimbaCasa member for a personal invitation.\n\n${siteUrl("/join")}`,
      });
    }
    return;
  }

  // Private messages: there's no conversation. Start gets a hello, anything else gets our contact form.
  const message = update.message;
  if (message && message.chat.type === "private") {
    // Pressing Start means the bot may write to them: remember it.
    const started = message.text?.startsWith("/start");
    if (message.from && started) {
      await getDb().update(users).set({ botDmStatus: "ok" })
        .where(eq(users.telegramId, message.from.id));
    }
    await botCall("sendMessage",
      englishCommunityMessage(message.chat.id, started ? "connected" : "help"));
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
  const when = datesToAgree(listing) ? null : listing.openEndedStartDay !== null ? formatOpenEnded(listing.openEndedStartDay, listing.minNights) : blocks.length > 0
    ? blocks.slice(0, 3).map((b) => formatRange(b.startDay, b.endDay)).join(", ") + (blocks.length > 3 ? ", …" : "")
    : null;
  const costs = listing.recurringMandatoryCost ? null : telegramMandatoryCosts(listing.mandatoryCosts);
  const details = listing.propertyDetails;
  const tags = [
    listing.flintaOnly && "FLINTA only",
    listing.anmeldung ? "Address registration possible"
      : listing.country === "DE" && (details?.registrationPossible === false ? "Address registration not possible"
        : details?.registrationByArrangement && "Address registration by arrangement"),
    details?.petPolicy === "by_agreement" ? "Pets by agreement"
      : details?.petPolicy === "not_allowed" ? "Pets not allowed"
      : listing.petsAllowed && "Pets welcome",
    details?.smoking === "Allowed" ? "Smoking indoors allowed"
      : details?.smoking === "Not allowed" && "No smoking indoors",
    ...careLines(details).map(({ text }) => escapeHtml(text)),
  ]
    .filter(Boolean).join(" · ");
  return [
    `🏠 <b>${escapeHtml(listing.title)}</b>`,
    `${escapeHtml([listing.neighbourhood, listing.city].filter(Boolean).join(", "))} · ${ROOM[listing.roomType]}`,
    ...(listing.swapOnly ? [] : [escapeHtml(formatAdvertisedPrice(listing, listing.currency, "en", true))]),
    ...(listing.utilityStatus === "included" ? ["Utilities included in rent"] : []),
    ...(listing.utilityStatus === "partly_included" ? ["Utilities partly included in rent"] : []),
    ...(listing.utilityStatus === "not_included" ? ["Utilities separate from rent"] : []),
    ...(costs ? [escapeHtml(costs)] : []),
    ...(when ? [`Free: ${escapeHtml(when)}`] : datesToAgree(listing) ? [datesToAgreeCopy.en] : []),
    ...(tags ? [tags] : []),
    ...(listing.swapDestination ? [`🔁 ${listing.swapOnly ? swapOnlyCopy.en : "Swap possible"}: ${escapeHtml(listing.swapDestination)}`] : []),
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
    // An open-ended home belongs with the longest stays.
    const nights = !listing ? 0 : listing.openEndedStartDay !== null ? Infinity
      : longestStay(listing.blocks.filter((block) => block.endDay > today));
    const button = { text: "View home", url: siteUrl(`/listing/${listingId}`) };
    const outcome = await syncTelegramPost(offerKey(listingId), text, placeTarget(listing, nights), button);
    if (outcome === "send_unknown" || outcome === "held_unknown" || outcome === "send_failed" || outcome === "edit_deferred") {
      console.warn(`Bot: group post for listing ${listingId}: ${outcome}`);
    }
    await syncSwapCopy(offerKey(listingId), Boolean(listing?.swapDestination), text, button);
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
  button: { text: string; url: string },
) {
  const group = offerTarget();
  const topic = swapTopicId();
  if (!group) return;
  const swapping = isSwap && topic !== null;
  await syncTelegramPost(swapKey(key), swapping ? text : null, swapping ? { chatId: group.chatId, topicId: topic } : group, button);
}

/** How long someone wants to stay: open-ended is the longest, and flexible dates count the stay, not the whole window. */
function searchNights(search: HousingRequest) {
  if (search.checkOut === null) return Infinity;
  const stay = search.flexibleDuration;
  if (stay) return stayLengthEnd(search.checkIn, { amount: stay.desired, unit: stay.unit }) - search.checkIn;
  return longestStay(requestPeriods(search).filter(period => period.endDay > todayInBerlin()));
}

/** Share only structured search details. The member-only page holds the note. */
export async function syncSearchPost(id: number) {
  await quietly(`update the group post for home search ${id}`, async () => {
    const found = await getActiveMemberSearch(id);
    const place = found && { country: found.country, city: found.city, lat: found.cityLat, lng: found.cityLng };
    const target = found ? searchTarget() && placeTarget(place, searchNights(found)) : offerTarget();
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
        `${publishedSearchHomeTypes.en[search.roomType]} · ${people}`,
        `${formatRequestedPeriods(search)}${search.datesFlexible ? " · flexible dates" : ""}`,
        ...(budgetNeedsReview ? ["Total budget to be confirmed for these dates"] : budget ? [`Budget: up to ${escapeHtml(budget)}`] : []),
        ...(swap ? ["Swap possible"] : []),
      ].join("\n");
    };
    const button = { text: "View search", url: siteUrl(`/requests/${id}`) };
    await syncTelegramPost(searchKey(id), text, target, button);
    const swap = found?.swapListingId != null && await isOwnPublishedListing(found.swapListingId, found.seekerId, getDb());
    await syncSwapCopy(searchKey(id), swap, text, button);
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
export async function retryTelegramPosts(deadline = Date.now() + 120_000): Promise<{ retried: number; heldUnknown: number }> {
  if (!isBotConfigured()) return { retried: 0, heldUnknown: 0 };
  const attention = await postsNeedingAttention();
  const deferred = await postsWithDeferredEdits();
  const [inactiveOffers, inactiveSearches] = await Promise.all([inactiveOfferPosts(), inactiveSearchPosts()]);
  const expiredPeriods = searchTarget() ? await offersWithExpiredPeriods() : [];
  const keys = new Set([...attention.filter((p) => p.state === "failed"), ...deferred, ...inactiveOffers, ...inactiveSearches, ...expiredPeriods]
    .map((post) => post.postKey));
  const retried = await syncPostsInTurn([...keys], deadline);
  const heldUnknown = attention.filter((p) => p.state === "unknown" || p.state === "pending").length;
  if (heldUnknown > 0) console.warn(`Bot: ${heldUnknown} group post(s) need an admin to check the group (state unknown).`);
  return { retried, heldUnknown };
}

/** Send the posts Telegram put off during a rush, including any that join the queue during the pauses. */
export async function sendWaitingTelegramPosts(deadline: number) {
  if (!isBotConfigured()) return;
  const tried = new Set<string>();
  while (Date.now() < deadline) {
    const waiting = (await postsWaitingForTelegram()).map(post => post.postKey).filter(key => !tried.has(key));
    if (!waiting.length) return;
    waiting.forEach(key => tried.add(key));
    await syncPostsInTurn(waiting, deadline);
  }
}

/** Sync one post after another. When Telegram asks for a pause, wait it out and try that post again. */
async function syncPostsInTurn(keys: string[], deadline: number) {
  // A home swap has two messages, and one sync covers both.
  const posts = new Set(keys.map(key => key.split(":").slice(0, 2).join(":")));
  const pause = () => { const group = groupId(); return group ? chatPauseMs(group) : 0; };
  let synced = 0;
  for (const post of posts) {
    const [kind, id] = post.split(":");
    if (kind !== "offer" && kind !== "search") continue;
    do {
      const wait = pause();
      if (Date.now() + wait >= deadline) return synced;
      if (wait) await new Promise(resolve => setTimeout(resolve, wait));
      await (kind === "offer" ? syncListingPost(Number(id)) : syncSearchPost(Number(id)));
    } while (pause() > 0);
    synced++;
  }
  return synced;
}
