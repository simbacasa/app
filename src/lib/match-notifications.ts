import { isEmailDispatchRetry } from "./email-dispatch-status";
import { accommodationQuote } from "./accommodation-cost";
import { formatMoney } from "./pricing";
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, lte, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { billingEmailDispatches, housingRequests, listings, matchNotificationDeliveries, matchNotificationEditMatches, matchNotificationItems, publishingMemberships, users, type User } from "@/db/schema";
import { siteUrl } from "./message-links";
import { todayInBerlin, formatRange } from "./dates";
import { onboardingReady } from "./onboarding-progress";
import { withPostOwnerLock, type Tx } from "./post-limits";
import { requestFields, requestToSearch, type HousingRequest } from "./requests";
import { requestPeriods } from "./request-periods";
import { runOpenEndedSearch, runSearch, type SharedAvailability } from "./search";
import { liveOfferFilter, liveSearchFilter } from "./post-discovery";
import { botCall, isBlockedByUser, isBotConfigured, TelegramError } from "./telegram-api";
import { searchAlertsHosted } from "./search-alert-settings";
import { searchAlertStopUrl } from "./search-alert-consent";
import { hasActiveMembership, publishingNow } from "./publishing-rights";
import { loadSearchAlertOffer } from "./shared-posts";
import { accountEmailDeliveryAvailable, sendAccountEmail } from "./billing-email";
import { selectedNotificationChannels, type MatchNotificationTransport } from "./match-notification-preference";

import { searchAlertCopy, searchAlertEmailText, searchAlertTelegram, type SearchAlertListing, type SearchAlertMessage } from "./search-alert-message";

type Frequency = "instant" | "digest";
type Candidate = {
  id: number;
  requestId: number;
  searchUpdatedAt: number;
  revision: number;
  total?: string;
  matchedStay?: SearchAlertListing["matchedStay"];
};
const RETRY_DELAY_MS = 60_000;

/** A local machine only writes to its own test recipients. Staging and production write to whoever asked for alerts. */
function allowlisted(value: string, names?: string) {
  return searchAlertsHosted() || (names?.split(",").some(entry => entry.trim().toLowerCase() === value.toLowerCase()) ?? false);
}

function recipient(user: User, transport: MatchNotificationTransport) {
  if (!onboardingReady(user)) return null;
  if (transport === "email") {
    const email = user.accountEmail;
    return email && user.accountEmailVerifiedAt && allowlisted(email, process.env.SEARCH_ALERT_TEST_EMAILS) &&
      accountEmailDeliveryAvailable(email) ? email : null;
  }
  return user.telegramId && user.botDmStatus === "ok" && isBotConfigured() &&
    allowlisted(String(user.telegramId), process.env.SEARCH_ALERT_TEST_CHAT_IDS) ? String(user.telegramId) : null;
}

async function candidatesFor(search: HousingRequest, listingId?: number, tx?: Tx, shared?: SharedAvailability): Promise<Candidate[]> {
  // Before/after comparison must include offers that already matched before opt-in.
  const since = tx ? undefined : search.matchNotificationSince ?? undefined;
  const swap = search.swapListingId !== null ? todayInBerlin() : undefined;
  const match = (id: number, revision: number, total?: string, matchedStay?: Candidate["matchedStay"]) => ({
    id, revision, requestId: search.id, searchUpdatedAt: search.updatedAt, total, matchedStay,
  });
  if (search.checkOut === null) {
    // Open-ended discovery checks actual move-in compatibility, capacity and recurring budget.
    // Reciprocal swap matching for indefinite stays remains outside this flow.
    if (swap !== undefined) return [];
    const offers = await runOpenEndedSearch(search, { listingId, changedSince: since }, tx);
    return offers.filter(offer => !offer.capacityUnknown && offer.neighbourhoodFit === "preferred" &&
      (search.maxBudgetCents === null || offer.budgetFit === "fits")).map(offer => match(offer.id, offer.matchChangedAt));
  }

  const matches = new Map<number, Candidate>();
  for (const period of requestPeriods(search)) {
    if (period.endDay <= todayInBerlin()) continue;
    const params = requestToSearch({ ...search, checkIn: period.startDay, checkOut: period.endDay });
    if (search.budgetPeriod === "total" && (params.totalBudgetCents === undefined ||
      (!search.flexibleDuration && params.checkIn < todayInBerlin()))) continue;
    const result = await runSearch({ ...params, candidateListingId: listingId, swapOnly: swap !== undefined,
      excludeHostId: search.seekerId, matchChangedSince: since, exactOnly: true }, tx, shared);
    for (const listing of result.exact) {
      if (listing.matchChangedAt === undefined || matches.has(listing.id)) continue;
      const stay = listing.matchingStay ?? { checkIn: result.checkIn, checkOut: result.checkOut };
      const quote = accommodationQuote(listing, stay);
      const nights = stay.checkOut - stay.checkIn;
      const duration = `${nights}-night stay`;
      const amount = quote?.complete && quote.totalCents !== undefined ? formatMoney(quote.totalCents, listing.currency, true, "en") : null;
      const total = amount ? search.flexibleDuration || search.datesFlexible
        ? `Estimated total for a qualifying ${duration} (${formatRange(stay.checkIn, stay.checkOut)}): ${amount}`
        : `${amount} for your requested ${duration}` : undefined;
      matches.set(listing.id, match(listing.id, listing.matchChangedAt, total, {
        dates: formatRange(stay.checkIn, stay.checkOut), nights, total: amount ?? undefined,
        flexible: Boolean(search.flexibleDuration || search.datesFlexible),
      }));
    }
  }
  return [...matches.values()];
}

/** Searches this offer doesn't fit. One query at a time: they share the edit transaction's connection. */
async function searchesWithoutOffer(tx: Tx, requests: HousingRequest[], listingId: number) {
  const shared: SharedAvailability = new Map();
  const unmatched: HousingRequest[] = [];
  for (const request of requests) {
    if (!(await candidatesFor(request, listingId, tx, shared)).length) unmatched.push(request);
  }
  return unmatched;
}

/** Capture the old comparison under the same listing lock as the edit and record only new matches. */
export async function trackOfferMatchEdit(tx: Tx, listingId: number, hostId: string) {
  const requests = await tx.select(requestFields).from(housingRequests).innerJoin(users, eq(housingRequests.seekerId, users.id))
    .where(and(liveSearchFilter(), ne(housingRequests.seekerId, hostId), ne(housingRequests.matchNotificationMode, "off"),
      isNotNull(housingRequests.matchNotificationTransport), isNotNull(housingRequests.matchNotificationSince)));
  const before = await searchesWithoutOffer(tx, requests, listingId);

  return async () => {
    const after = new Set(await searchesWithoutOffer(tx, before, listingId));
    for (const request of before) {
      if (after.has(request)) continue;
      const [current] = await tx.select({ since: housingRequests.matchNotificationSince }).from(housingRequests)
        .where(and(eq(housingRequests.id, request.id), eq(housingRequests.updatedAt, request.updatedAt))).for("key share");
      if (current?.since == null || current.since !== request.matchNotificationSince) continue;
      await tx.insert(matchNotificationEditMatches).values({ requestId: request.id, listingId, consentSince: current.since })
        .onConflictDoUpdate({ target: [matchNotificationEditMatches.listingId, matchNotificationEditMatches.requestId],
          set: { consentSince: current.since } });
    }
  };
}

const frequencyFor = (search: HousingRequest) => search.matchNotificationMode === "instant" ? "instant" : "digest";
const emailKey = (id: number) => `search-alert:${id}`;

async function sendMatches(memberId: string, frequency: Frequency, transport: MatchNotificationTransport, candidates: Candidate[], edited: boolean) {
  if (!candidates.length) return false;
  const db = getDb();
  const day = todayInBerlin();
  const ids = [...new Set(candidates.map(candidate => candidate.id))];
  const ready = await Promise.all(ids.map(async id => [id, await loadSearchAlertOffer(id)] as const));
  const posts = new Map(ready);

  const reservation = await withPostOwnerLock(memberId, async tx => {
    const [member] = await tx.select().from(users).where(eq(users.id, memberId));
    const destination = member && recipient(member, transport);
    if (!destination || !await hasActiveMembership(tx, memberId, publishingNow())) return null;
    if (frequency === "digest") {
      const [alreadySent] = await tx.select({ id: matchNotificationDeliveries.id }).from(matchNotificationDeliveries)
        .where(and(eq(matchNotificationDeliveries.memberId, memberId), eq(matchNotificationDeliveries.channel, "digest"),
          eq(matchNotificationDeliveries.transport, transport), eq(matchNotificationDeliveries.deliveryDay, day),
          ne(matchNotificationDeliveries.state, "retry"))).limit(1);
      if (alreadySent) return null;
    }

    const recorded = await tx.select({ item: matchNotificationItems, attempt: matchNotificationDeliveries })
      .from(matchNotificationItems).innerJoin(matchNotificationDeliveries,
        eq(matchNotificationItems.deliveryId, matchNotificationDeliveries.id))
      .where(and(eq(matchNotificationDeliveries.memberId, memberId), eq(matchNotificationDeliveries.transport, transport), inArray(matchNotificationItems.listingId, ids)));
    const live = await tx.select({ id: listings.id, revision: listings.matchChangedAt, createdAt: listings.createdAt, version: listings.updatedAt, deposit: listings.depositCents, currency: listings.currency })
      .from(listings).innerJoin(users, eq(listings.hostId, users.id))
      .where(and(inArray(listings.id, ids), liveOfferFilter())).orderBy(desc(listings.createdAt), desc(listings.id));
    const searches = await tx.select(requestFields).from(housingRequests).innerJoin(users, eq(housingRequests.seekerId, users.id))
      .where(and(eq(housingRequests.seekerId, memberId), liveSearchFilter(),
        inArray(housingRequests.id, [...new Set(candidates.map(candidate => candidate.requestId))])));
    const transitions = await tx.select().from(matchNotificationEditMatches)
      .where(and(inArray(matchNotificationEditMatches.listingId, ids),
        inArray(matchNotificationEditMatches.requestId, searches.map(search => search.id))));
    const selected: { candidate: Candidate; item: SearchAlertListing }[] = [];
    for (const listing of live) {
      if ((frequency === "instant" && selected.length > 0) || recorded.some(({ item, attempt }) => item.listingId === listing.id &&
        (attempt.state !== "retry" || (attempt.retryAt !== null && attempt.retryAt > new Date())))) continue;
      const post = posts.get(listing.id);
      if (!post || post.version !== listing.version) continue;
      const candidate = candidates.find(row => row.id === listing.id && row.revision === listing.revision &&
        searches.some(search => row.requestId === search.id && row.searchUpdatedAt === search.updatedAt &&
          search.matchNotificationMode !== "off" && frequencyFor(search) === frequency &&
          selectedNotificationChannels(search.matchNotificationTransport).includes(transport) && search.matchNotificationSince !== null &&
          listing.revision >= search.matchNotificationSince &&
          ((!edited && listing.createdAt >= search.matchNotificationSince) ||
            transitions.some(edit => edit.listingId === listing.id && edit.requestId === search.id &&
              edit.consentSince === search.matchNotificationSince) ||
            recorded.some(({ item, attempt }) => item.listingId === listing.id && item.requestId === search.id &&
              attempt.state === "retry" && attempt.createdAt.getTime() >= search.matchNotificationSince!))));
      if (!candidate) continue;
      const item: SearchAlertListing = {
        title: post.title, city: post.city, country: post.country, location: post.place, type: post.type, dates: post.dates,
        price: post.price, estimate: candidate.total, matchedStay: candidate.matchedStay, qualification: post.qualification,
        deposit: listing.deposit ? `Refundable deposit: ${formatMoney(listing.deposit, listing.currency, true, "en")}` : null,
        url: siteUrl(`/listing/${listing.id}`), requestId: candidate.requestId,
      };
      selected.push({ candidate, item });
    }
    if (!selected.length) return null;
    const previous = transport === "email" ? recorded.find(({ attempt }) =>
      attempt.channel === frequency && attempt.state === "retry"
      && selected.every(({ candidate }) => recorded.some(({ item }) =>
        item.deliveryId === attempt.id && item.listingId === candidate.id && item.requestId === candidate.requestId)))?.attempt : undefined;
    const previousItems = previous ? await tx.select({ id: matchNotificationItems.listingId })
      .from(matchNotificationItems).where(eq(matchNotificationItems.deliveryId, previous.id)) : [];
    let attempt: { id: number };
    if (previous && previousItems.length === selected.length) {
      [attempt] = await tx.update(matchNotificationDeliveries).set({ state: "uncertain", retryAt: null, deliveryDay: day })
        .where(eq(matchNotificationDeliveries.id, previous.id)).returning({ id: matchNotificationDeliveries.id });
    } else {
      [attempt] = await tx.insert(matchNotificationDeliveries).values({
        memberId, channel: frequency, transport, deliveryDay: day, state: "uncertain",
      }).returning({ id: matchNotificationDeliveries.id });
      await tx.insert(matchNotificationItems).values(selected.map(({ candidate }) => ({
        deliveryId: attempt.id, requestId: candidate.requestId, listingId: candidate.id, quality: "exact" as const,
      })));
    }
    return { id: attempt.id, destination, message: { frequency, stopUrl: searchAlertStopUrl(attempt.id), firstName: member.name?.trim().split(/\s+/)[0] || null, listings: selected.map(row => row.item) } satisfies SearchAlertMessage };
  });
  if (!reservation) return false;
  const update = (state: "retry" | "sent", retryAt: Date | null = null) =>
    db.update(matchNotificationDeliveries).set({ state, retryAt }).where(eq(matchNotificationDeliveries.id, reservation.id));
  const { message, destination } = reservation;

  if (transport === "email") {
    const key = emailKey(reservation.id);
    if (!await sendAccountEmail(key, destination, searchAlertCopy(message).subject, searchAlertEmailText(message),
      { scenario: "search-alert", locale: "en", searchAlert: message })) {
      const [attempt] = await db.select({ state: billingEmailDispatches.state, retryAt: billingEmailDispatches.retryAt })
        .from(billingEmailDispatches).where(eq(billingEmailDispatches.key, key));
      if (!attempt || isEmailDispatchRetry(attempt.state)) await update("retry", attempt?.retryAt ?? new Date(Date.now() + RETRY_DELAY_MS));
      return false;
    }
  } else {
    try {
      const payload = searchAlertTelegram(message);
      if (!payload) return false;
      await botCall("sendMessage", { chat_id: Number(destination), ...payload });
    } catch (error) {
      if (isBlockedByUser(error)) {
        await db.update(users).set({ botDmStatus: "blocked" })
          .where(and(eq(users.id, memberId), eq(users.telegramId, Number(destination))));
      }
      if (error instanceof TelegramError) {
        await update("retry", new Date(Date.now() + Math.max(RETRY_DELAY_MS, (error.retryAfter ?? 0) * 1000)));
      }
      return false;
    }
  }
  await update("sent");
  return true;
}

/** Alerts switched on before members could choose a channel always went by Telegram, so they stay on there. */
async function keepEarlierAlertsOn() {
  await getDb().update(housingRequests).set({ matchNotificationTransport: "telegram" })
    .where(and(isNull(housingRequests.matchNotificationTransport), ne(housingRequests.matchNotificationMode, "off"),
      isNotNull(housingRequests.matchNotificationSince)));
}

async function deliver(frequency: Frequency, listingId?: number, edited = false) {
  await keepEarlierAlertsOn();
  const rows = await getDb().select({ request: requestFields, member: users }).from(housingRequests)
    .innerJoin(users, eq(housingRequests.seekerId, users.id))
    .where(and(liveSearchFilter(), eq(housingRequests.matchNotificationMode, frequency === "instant" ? "instant" : "daily"),
      isNotNull(housingRequests.matchNotificationTransport), isNotNull(housingRequests.matchNotificationSince)))
    .orderBy(asc(housingRequests.id));
  // Alerts belong to the paid membership. A lapsed member keeps the setting, and sending resumes on renewal.
  const now = publishingNow();
  const paying = rows.length ? new Set((await getDb().selectDistinct({ id: publishingMemberships.userId }).from(publishingMemberships)
    .where(and(inArray(publishingMemberships.userId, [...new Set(rows.map(row => row.member.id))]),
      lte(publishingMemberships.startsAt, now), gt(publishingMemberships.endsAt, now)))).map(row => row.id)) : new Set<string>();
  const groups = new Map<string, { transport: MatchNotificationTransport; rows: typeof rows }>();
  for (const row of rows) {
    if (!paying.has(row.member.id)) continue;
    for (const transport of selectedNotificationChannels(row.request.matchNotificationTransport)) {
      if (!recipient(row.member, transport)) continue;
      const key = `${row.member.id}:${transport}`;
      const group = groups.get(key);
      if (group) group.rows.push(row);
      else groups.set(key, { transport, rows: [row] });
    }
  }
  let sent = 0;
  for (const { transport, rows: group } of groups.values()) {
    const [{ member }] = group;
    try {
      const candidates = (await Promise.all(group.map(row => candidatesFor(row.request, listingId)))).flat();
      if (frequency === "instant" && listingId === undefined) {
        const byHome = new Map<number, Candidate[]>();
        for (const candidate of candidates) {
          const matches = byHome.get(candidate.id);
          if (matches) matches.push(candidate);
          else byHome.set(candidate.id, [candidate]);
        }
        for (const matches of byHome.values()) {
          if (await sendMatches(member.id, frequency, transport, matches, edited)) sent++;
        }
      } else if (await sendMatches(member.id, frequency, transport, candidates, edited)) sent++;
    } catch (error) {
      console.warn("Search alert processing failed", error instanceof Error ? error.name : "UnknownError");
    }
  }
  return sent;
}

export function notifyListingMatches(listingId: number, edited = false) {
  return deliver("instant", listingId, edited);
}

export async function sendDailyMatchNotifications() {
  const instant = await deliver("instant");
  const digests = await deliver("digest");
  return { instant, digests };
}
