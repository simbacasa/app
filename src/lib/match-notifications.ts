import { formatFlexibleDuration } from "./flexible-search";
import { accommodationQuote, formatAdvertisedPrice, recurringCostsUnknown } from "./accommodation-cost";
import { formatMoney } from "./pricing";
import { and, eq, gt, inArray, ne, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { housingRequests, listings, matchNotificationDeliveries, matchNotificationItems, users, type User } from "@/db/schema";
import { escapeHtml, siteUrl } from "./bot";
import { formatRange, todayInBerlin } from "./dates";
import { explainShortfall } from "./matching";
import { hasAcceptedOnboarding } from "./onboarding-progress";
import { withPostOwnerLock } from "./post-limits";
import { getRequest, isActiveRequest, requestFields, requestToSearch, type HousingRequest } from "./requests";
import { formatRequestedPeriods, requestPeriods } from "./request-periods";
import { runOpenEndedSearch, runSearch, type ResultListing, type SearchResults } from "./search";
import { searchHasAvailability, verifiedPostOwner } from "./post-discovery";
import { isIdVerified } from "./session";
import { botCall, isBlockedByUser, isBotConfigured, TelegramError } from "./telegram-api";

type Channel = "instant" | "digest";
type Quality = "exact" | "near";
type Candidate = {
  requestId: number;
  searchUpdatedAt: number;
  search: string;
  listing: Pick<ResultListing, "id" | "title" | "currency" | "matchChangedAt" | "priceNightCents" | "priceWeekCents" | "priceMonthCents" | "fixedStayPrice" | "mandatoryCosts" | "recurringMandatoryCost" | "oneTimeMandatoryCostCents" | "utilityStatus" | "utilitiesIncluded">;
  quality: Quality;
  reason?: string;
  stayTotalCents?: number;
};

const MAX_LISTINGS = 8;
const RETRY_DELAY_MS = 60_000;

function canReceive(user: User) {
  return user.memberStatus === "member" && !user.isBanned && hasAcceptedOnboarding(user) &&
    isIdVerified(user) && !!user.telegramId && user.botDmStatus === "ok";
}

export function notificationChannel(mode: HousingRequest["matchNotificationMode"], quality: Quality): Channel | null {
  if (mode === "off") return null;
  return mode === "instant" && quality === "exact" ? "instant" : "digest";
}

/** A near match must still work on rent and eligibility, and cover at least 80% of the requested stay. */
export function strongNearMatch(offer: SearchResults["nearMisses"][number]): string | null {
  const [shortfall] = offer.near.shortfalls;
  if (offer.near.shortfalls.length !== 1 || shortfall?.kind !== "partialAvailability" ||
    shortfall.availableNights / shortfall.wantedNights < 0.8 ||
    (offer.minNights !== null && shortfall.availableNights < offer.minNights)) return null;
  return explainShortfall(shortfall, offer.currency);
}

async function candidatesFor(search: HousingRequest, channel: Channel, listingId?: number): Promise<Candidate[]> {
  if (search.checkOut === null) {
    if (notificationChannel(search.matchNotificationMode, "near") !== channel) return [];
    const openOffers = await runOpenEndedSearch(search, { listingId, changedSince: search.matchNotificationSince ?? undefined });
    return openOffers.filter(offer => !offer.capacityUnknown && offer.neighbourhoodFit === "preferred" && (offer.budgetFit === "fits" || search.maxBudgetCents === null)).map(offer => ({
      requestId: search.id, searchUpdatedAt: search.updatedAt, search: `${search.city}, ${formatRequestedPeriods(search)}`,
      listing: { ...offer.amounts, id: offer.id, currency: offer.currency, title: offer.title, matchChangedAt: offer.matchChangedAt },
      quality: "near", reason: "Open-ended availability. Confirm your preferred dates with the host.",
    }));
  }
  const matches = new Map<number, Candidate>();
  for (const period of requestPeriods(search)) {
    if (period.endDay <= todayInBerlin()) continue;
    const params = requestToSearch({ ...search, checkIn: period.startDay, checkOut: period.endDay });
    // The total belongs to the original stay. Never classify a different period as affordable.
    if (search.budgetPeriod === "total" && (params.totalBudgetCents === undefined || !search.flexibleDuration && params.checkIn < todayInBerlin())) continue;
    const result = await runSearch({ ...params, candidateListingId: listingId,
      excludeHostId: search.seekerId, matchChangedSince: search.matchNotificationSince ?? undefined });
    const label = `${search.city}, ${formatRange(result.checkIn, result.checkOut)}`;
    const flexibleLabel = search.flexibleDuration && `${label} · Desired stay: ${formatFlexibleDuration(search.flexibleDuration)}`;
    const add = (listing: ResultListing, quality: Quality, reason?: string) => {
      if (matches.get(listing.id)?.quality === "exact") return;
      const stay = listing.matchingStay ?? { checkIn: result.checkIn, checkOut: result.checkOut };
      const quote = quality === "exact" ? accommodationQuote(listing, stay) : null;
      const searchLabel = flexibleLabel && listing.matchingStay
        ? `${flexibleLabel} · Possible stay: ${formatRange(stay.checkIn, stay.checkOut)}`
        : flexibleLabel || label;
      matches.set(listing.id, { listing, quality, reason, requestId: search.id, search: searchLabel, searchUpdatedAt: search.updatedAt,
        ...(quote?.complete ? { stayTotalCents: quote.totalCents } : {}) });
    };
    for (const listing of result.exact) add(listing, "exact");
    for (const listing of result.unconfirmed ?? []) {
      if (listing.neighbourhoodFit === "preferred" && listing.maxGuests !== null && listing.flexibleNights > 0 &&
        listing.flexibleNights / (listing.matchingStay ? listing.matchingStay.checkOut - listing.matchingStay.checkIn : result.checkOut - result.checkIn) <= 0.2) {
        add(listing, "near", `${listing.flexibleNights} of the requested nights marked tentative.`);
      }
    }
    for (const listing of result.nearMisses) {
      if (listing.neighbourhoodFit !== "preferred" || listing.maxGuests === null || listing.flexibleNights > 0 || (search.maxBudgetCents !== null && recurringCostsUnknown(listing))) continue;
      const reason = strongNearMatch(listing);
      if (reason) add(listing, "near", reason);
    }
  }
  return [...matches.values()].filter(match => notificationChannel(search.matchNotificationMode, match.quality) === channel);
}

export function matchNotificationText(channel: Channel, candidates: Candidate[], de = false) {
  const grouped = new Map<number, Candidate[]>();
  for (const candidate of candidates) {
    const group = grouped.get(candidate.listing.id);
    if (group) group.push(candidate);
    else grouped.set(candidate.listing.id, [candidate]);
  }
  return [
    channel === "instant" ? (de ? "<b>Vielleicht etwas für dich? ☀️</b>" : "<b>Something for you? ☀️</b>")
      : (de ? "<b>Deine Treffer von heute ☀️</b>" : "<b>Today's matches ☀️</b>"),
    ...[...grouped.values()].map(entries => {
      const { listing } = entries[0];
      return [
        `<b>${escapeHtml(listing.title)}</b>`,
        escapeHtml(formatAdvertisedPrice(listing, listing.currency, "en", true)),
        ...entries.map(entry => {
          const label = entry.quality === "exact" ? (de ? "Passt zu deiner Suche" : "Fits your search") : (de ? "Passt fast" : "Almost a match");
          const price = entry.stayTotalCents === undefined ? null
            : `${formatMoney(entry.stayTotalCents, listing.currency, true, de ? "de" : "en")} ${de ? "für den Aufenthalt" : "for the stay"}`;
          return escapeHtml([label, entry.search, price, entry.reason].filter(Boolean).join(" · "));
        }),
      ].join("\n");
    }),
  ].join("\n\n");
}

async function sendMatches(memberId: string, channel: Channel, candidates: Candidate[]) {
  if (!candidates.length) return "skipped";
  const day = todayInBerlin();
  // Reserve before doing network I/O. If the process crashes or Telegram never replies,
  // keep this reservation: repeating a possibly delivered DM would create duplicates.
  const reservation = await withPostOwnerLock(memberId, async (tx) => {
    const [member] = await tx.select().from(users).where(eq(users.id, memberId));
    if (!member || !canReceive(member)) return null;
    if (channel === "digest") {
      const [alreadySent] = await tx.select({ id: matchNotificationDeliveries.id }).from(matchNotificationDeliveries)
        .where(and(eq(matchNotificationDeliveries.memberId, memberId), eq(matchNotificationDeliveries.channel, "digest"),
          eq(matchNotificationDeliveries.deliveryDay, day), ne(matchNotificationDeliveries.state, "retry"))).limit(1);
      if (alreadySent) return null;
    }
    const recorded = await tx.select({ item: matchNotificationItems, attempt: matchNotificationDeliveries })
      .from(matchNotificationItems).innerJoin(matchNotificationDeliveries,
        eq(matchNotificationItems.deliveryId, matchNotificationDeliveries.id))
      .where(and(eq(matchNotificationDeliveries.memberId, memberId),
        inArray(matchNotificationItems.listingId, [...new Set(candidates.map(candidate => candidate.listing.id))])));
    const searchById = new Map<number, HousingRequest | null>();
    const valid: Candidate[] = [];
    const selected = new Set<number>();
    for (const candidate of candidates) {
      if (selected.size >= MAX_LISTINGS && !selected.has(candidate.listing.id)) continue;
      if (recorded.some(({ item, attempt }) => item.requestId === candidate.requestId &&
        item.listingId === candidate.listing.id && (item.quality === candidate.quality || item.quality === "exact") &&
        (attempt.state !== "retry" || (attempt.retryAt !== null && attempt.retryAt > new Date())))) continue;
      if (!searchById.has(candidate.requestId)) searchById.set(candidate.requestId, await getRequest(candidate.requestId, tx));
      const search = searchById.get(candidate.requestId);
      if (!search || search.seekerId !== memberId || !isActiveRequest(search) ||
        search.updatedAt !== candidate.searchUpdatedAt || notificationChannel(search.matchNotificationMode, candidate.quality) !== channel) continue;
      const [current] = await tx.select({ revision: listings.matchChangedAt, status: listings.status }).from(listings)
        .where(eq(listings.id, candidate.listing.id));
      if (!current || current.status !== "published" || current.revision !== candidate.listing.matchChangedAt ||
        search.matchNotificationSince === null || current.revision < search.matchNotificationSince) continue;
      if (matchNotificationText(channel, [...valid, candidate]).length > 3900) continue;
      valid.push(candidate);
      selected.add(candidate.listing.id);
    }
    if (!valid.length) return null;
    const [attempt] = await tx.insert(matchNotificationDeliveries).values({
      memberId, channel, deliveryDay: day, state: "uncertain",
    }).returning({ id: matchNotificationDeliveries.id });
    await tx.insert(matchNotificationItems).values(valid.map(candidate => ({
      deliveryId: attempt.id, requestId: candidate.requestId, listingId: candidate.listing.id, quality: candidate.quality,
    })));
    return { id: attempt.id, telegramId: member.telegramId!, valid };
  });
  if (!reservation) return "skipped";

  try {
    const instant = channel === "instant";
    const direct = instant && reservation.valid.every(candidate => candidate.listing.id === reservation.valid[0].listing.id);
    const path = direct ? `/listing/${reservation.valid[0].listing.id}` : `/explore?mine=${reservation.valid[0].requestId}`;
    await botCall("sendMessage", {
      chat_id: reservation.telegramId, parse_mode: "HTML",
      text: matchNotificationText(channel, reservation.valid, false), link_preview_options: { is_disabled: true },
      reply_markup: { inline_keyboard: [[{
        text: instant ? "Take a look" : "Explore matches",
        url: siteUrl(path),
      }]] },
    });
  } catch (error) {
    if (isBlockedByUser(error)) {
      await getDb().update(users).set({ botDmStatus: "blocked" })
        .where(and(eq(users.id, memberId), eq(users.telegramId, reservation.telegramId)));
    }
    if (error instanceof TelegramError) {
      await getDb().update(matchNotificationDeliveries).set({
        state: "retry", retryAt: new Date(Date.now() + Math.max(RETRY_DELAY_MS, (error.retryAfter ?? 0) * 1000)),
      }).where(eq(matchNotificationDeliveries.id, reservation.id));
      return "retry";
    }
    return "uncertain";
  }
  await getDb().update(matchNotificationDeliveries).set({ state: "sent" })
    .where(eq(matchNotificationDeliveries.id, reservation.id));
  return "sent";
}

async function deliver(channel: Channel, { listingId, requestId }: { listingId?: number; requestId?: number } = {}) {
  if (!isBotConfigured()) return 0;
  const rows = await getDb().select({ request: requestFields, member: users }).from(housingRequests)
    .innerJoin(users, eq(housingRequests.seekerId, users.id))
    .where(and(requestId === undefined ? undefined : eq(housingRequests.id, requestId),
      eq(housingRequests.status, "open"), searchHasAvailability(todayInBerlin()),
      ne(housingRequests.matchNotificationMode, "off"), verifiedPostOwner(), eq(users.botDmStatus, "ok")));
  let sent = 0;
  const byMember = new Map<string, typeof rows>();
  for (const row of rows) {
    const searches = byMember.get(row.member.id);
    if (searches) searches.push(row);
    else byMember.set(row.member.id, [row]);
  }
  for (const [memberId, searches] of byMember) {
    if (!canReceive(searches[0].member)) continue;
    try {
      const candidates: Candidate[] = [];
      for (const { request } of searches) {
        if (channel === "instant" && request.matchNotificationMode !== "instant") continue;
        candidates.push(...await candidatesFor(request, channel, listingId));
      }
      if (await sendMatches(memberId, channel, candidates) === "sent") sent++;
    } catch (error) {
      console.warn("Match notification processing failed", error instanceof Error ? error.name : "UnknownError");
    }
  }
  return sent;
}

export function notifyListingMatches(listingId: number) {
  return deliver("instant", { listingId });
}

export function notifySearchMatches(requestId: number) {
  return deliver("instant", { requestId });
}

export async function sendDailyMatchNotifications() {
  const instant = await deliver("instant");
  const digests = await deliver("digest");
  return { instant, digests };
}
