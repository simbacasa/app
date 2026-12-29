/**
 * Stays a guest told us about. The host confirms them, because otherwise anyone could claim a stay and
 * review a stranger. If the host doesn't answer or says no, the guest can ask our team.
 * Nothing in here counts as a stay: only a confirmed claim becomes a row in `stays`.
 */
import { randomUUID } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb, getSql } from "@/db";
import { availabilityBlocks, listings, stayClaims, stays, users } from "@/db/schema";
import { mergeBlocks } from "./blocks";
import { formatDay, formatRange, toDayNumber, todayInBerlin } from "./dates";
import { photoUrl } from "./photos";
import { withPostOwnerLock, type Tx } from "./post-limits";
import { coverPosition, type CoverFraming } from "./property-details";
import { Refusal } from "./refusal";
import { bookOpenNights, coveredNights, holdOfferNights } from "./stay-dates";
import { recordStay } from "./stays";
import { setListingStatus } from "./listings";

/** How long the host has before we offer the guest our help. */
export const HOST_ANSWER_DAYS = 3;
/** Questions disappear from My Posts after this long. The links in the messages keep working. */
export const PROMPT_DAYS = 30;

export type ClaimPeriod = { startDay: number; endDay: number | null };
export class StayClaimError extends Refusal {}

/** Dates from a form. The move-out day can be left out. */
export function claimPeriod(startsOn: unknown, endsOn: unknown): ClaimPeriod {
  try {
    if (typeof startsOn !== "string") throw new Error();
    const startDay = toDayNumber(startsOn);
    const endDay = endsOn === null || endsOn === undefined || endsOn === "" ? null : toDayNumber(String(endsOn));
    if (endDay === null || endDay > startDay) return { startDay, endDay };
  } catch { /* the same answer for both */ }
  throw new StayClaimError("Choose a move-in and a later move-out date.");
}

/** The dates of a stay in one go, or in several parts that are confirmed together. */
export function claimPeriods({ startsOn, endsOn, periods }: { startsOn?: unknown; endsOn?: unknown; periods?: unknown }): ClaimPeriod[] {
  if (periods === undefined) return [claimPeriod(startsOn, endsOn)];
  // Nobody gets near fifty in the form. It only keeps made-up requests small.
  if (!Array.isArray(periods) || !periods.length || periods.length > 50) throw new StayClaimError("Choose the dates of your stay.");
  const dates = periods.map(period => claimPeriod(period?.startsOn, period?.endsOn)).sort((a, b) => a.startDay - b.startDay);
  if (dates.some((period, index) => index > 0 && overlap([dates[index - 1]], [period]))) throw new StayClaimError("Some of these dates overlap. Please check them.");
  return dates;
}

export const formatClaimPeriods = (periods: ClaimPeriod[]) => periods.map(({ startDay, endDay }) =>
  endDay === null ? `from ${formatDay(startDay)}` : formatRange(startDay, endDay)).join(" · ");

export const claimIsOver = (periods: ClaimPeriod[], today = todayInBerlin()) => periods.every(({ endDay }) => endDay !== null && endDay <= today);

/** Without a move-out day only the first night is certain. */
const nights = ({ startDay, endDay }: ClaimPeriod) => ({ startDay, endDay: endDay ?? startDay + 1 });
const overlap = (a: ClaimPeriod[], b: ClaimPeriod[]) => a.map(nights).some(one => b.map(nights).some(two =>
  one.startDay < two.endDay && two.startDay < one.endDay));

export interface HomeChoice { id: string; name: string; detail: string; image: string | null; position?: string; host: { id: string; name: string | null; image: string | null } }

/** Homes a guest can choose from: those whose host they contacted, or those of a member they search for. */
export async function homesForGuest(guestId: string, query?: string): Promise<HomeChoice[]> {
  const term = query?.trim() ?? "";
  if (query !== undefined && (term.length < 2 || term.length > 100)) return [];
  const db = getSql();
  const handle = (term.startsWith("@") ? term : `@${term}`).toLowerCase();
  const byName = term.startsWith("@") ? db`false` : db`h.name ILIKE ${`%${term.replace(/[\\%_]/g, "\\$&")}%`}`;
  // The photo helps to tell two homes apart. Of a post that is offline only a guest who was in touch sees it.
  const rows = await db<{ id: number; title: string; city: string; photo: string | null; framing: CoverFraming | null; host_id: string; host: string | null; image: string | null }[]>`
    SELECT l.id,l.title,l.city,h.id AS host_id,h.name AS host,h.image,l.property_details->'coverFraming' AS framing,
      CASE WHEN l.status='published' OR asked.at IS NOT NULL
        THEN (SELECT p.r2_key FROM listing_photos p WHERE p.listing_id=l.id ORDER BY p.sort_order,p.id LIMIT 1) END AS photo
    FROM listings l JOIN users h ON h.id=l.host_id
    LEFT JOIN LATERAL (SELECT max(c.revealed_at) AS at FROM contact_reveals c
      WHERE c.viewer_id=${guestId} AND (c.listing_id=l.id OR c.member_id=l.host_id)) asked ON true
    WHERE l.status IN ('published','paused','taken','archived') AND h.id<>${guestId} AND h.member_status='member' AND NOT h.is_banned
      AND ${query === undefined ? db`asked.at IS NOT NULL` : db`(lower(h.telegram_handle)=${handle} OR ${byName})`}
    ORDER BY asked.at DESC NULLS LAST,l.updated_at DESC,l.id DESC LIMIT 24`;
  return rows.map(row => ({ id: String(row.id), name: row.title, detail: row.city,
    image: row.photo && photoUrl(row.photo, 400), position: coverPosition(row.framing),
    host: { id: row.host_id, name: row.host?.trim().split(/\s+/)[0] || null, image: row.image } }));
}

export type ClaimResult = { kind: "asked" | "waiting"; id: string; host: string } | { kind: "recorded"; arrangement: string; host: string };

/** The guest says whose home it is. The caller holds the guest's lock, so the same stay isn't sent twice. */
export async function claimStay(tx: Tx, guestId: string, listingId: number, periods: ClaimPeriod[]): Promise<ClaimResult> {
  if (!periods.length) throw new StayClaimError("Choose the dates of your stay.");
  const [home] = Number.isSafeInteger(listingId) ? await tx.select({ title: listings.title, status: listings.status, hostId: users.id, host: users.name,
    member: users.memberStatus, banned: users.isBanned }).from(listings).innerJoin(users, eq(users.id, listings.hostId)).where(eq(listings.id, listingId)) : [];
  if (!home || home.hostId === guestId || home.member !== "member" || home.banned || home.status === "hidden" || home.status === "draft") {
    throw new StayClaimError("Choose a home shared by a SimbaCasa member.");
  }
  const host = home.host?.trim().split(/\s+/)[0] || "Your host";
  const recorded = await tx.select({ startsOn: stays.startsOn, endsOn: stays.endsOn, arrangement: stays.arrangementId }).from(stays)
    .where(and(eq(stays.listingId, listingId), eq(stays.guestId, guestId), isNull(stays.cancelledAt), eq(stays.denied, false)));
  const same = recorded.find(stay => stay.arrangement && stay.startsOn !== null && overlap([{ startDay: stay.startsOn, endDay: stay.endsOn }], periods));
  const before = await tx.select().from(stayClaims).where(and(eq(stayClaims.listingId, listingId), eq(stayClaims.guestId, guestId)));
  // Dates the guest added to ones we know already are still news to the host.
  const known = [...recorded.flatMap(stay => stay.startsOn === null ? [] : [{ startDay: stay.startsOn, endDay: stay.endsOn }]),
    ...before.filter(claim => claim.answer !== "confirmed").flatMap(claim => claim.periods)];
  const added = periods.filter(period => !overlap(known, [period]));
  if (added.length) periods = added;
  else if (same) return { kind: "recorded", arrangement: same.arrangement!, host };
  // Also when the host said no: the way from there is our team, not another message to the host.
  const open = before.find(claim => claim.answer !== "confirmed" && overlap(claim.periods, periods));
  if (open) return { kind: "waiting", id: open.id, host };
  const [claim] = await tx.insert(stayClaims).values({ guestId, hostId: home.hostId, listingId, listingTitle: home.title, periods }).returning({ id: stayClaims.id });
  return { kind: "asked", id: claim.id, host };
}

export type ClaimState = "waiting" | "declined" | "team" | "closed" | "confirmed";
type StateFields = Pick<typeof stayClaims.$inferSelect, "answer" | "answeredBy" | "teamAskedAt">;

/** "closed": our team looked into it and couldn't confirm it. */
export function claimState({ answer, answeredBy, teamAskedAt }: StateFields): ClaimState {
  if (answer === "confirmed") return "confirmed";
  if (answeredBy === "team") return "closed";
  return teamAskedAt ? "team" : answer === "declined" ? "declined" : "waiting";
}

const canAskTeam = (claim: StateFields & { createdAt: Date }, now = new Date()) => {
  const state = claimState(claim);
  return state === "declined" || (state === "waiting" && now.getTime() - claim.createdAt.getTime() >= HOST_ANSWER_DAYS * 86_400_000);
};

const isId = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);

export type ClaimView = Awaited<ReturnType<typeof claimsOf>>[number];

/** What this member sees of the claims they're part of. Nobody hears about the claim of a suspended guest. */
async function claimsOf(memberId: string, id?: string) {
  const rows = await getDb().select({ claim: stayClaims,
    guest: { name: sql<string | null>`g.name`, image: sql<string | null>`g.image`, active: sql<boolean>`g.member_status='member' AND NOT g.is_banned` },
    host: { name: sql<string | null>`h.name`, image: sql<string | null>`h.image`, active: sql<boolean>`h.member_status='member' AND NOT h.is_banned` },
    openEnded: sql<boolean>`coalesce(l.open_ended_start_day IS NOT NULL,false)`,
  }).from(stayClaims).innerJoin(sql`users g`, sql`g.id=${stayClaims.guestId}`).innerJoin(sql`users h`, sql`h.id=${stayClaims.hostId}`)
    .leftJoin(sql`listings l`, sql`l.id=${stayClaims.listingId}`)
    .where(and(id ? eq(stayClaims.id, id) : undefined, sql`${memberId} IN (${stayClaims.guestId},${stayClaims.hostId})`))
    .orderBy(stayClaims.createdAt);
  return rows.flatMap(({ claim, guest, host, openEnded }) => {
    const asHost = claim.hostId === memberId;
    const other = asHost ? guest : host;
    if (asHost && !guest.active) return [];
    return [{
      id: claim.id, asHost, title: claim.listingTitle, periods: claim.periods, state: claimState(claim), canAskTeam: !asHost && canAskTeam(claim),
      declinedByHost: claim.answer === "declined" && claim.answeredBy === "host",
      arrangement: claim.arrangementId, openEnded, since: claim.answeredAt ?? claim.createdAt,
      name: other.active ? other.name?.trim().split(/\s+/)[0] || "Your fellow member" : "A SimbaCasa member",
      image: other.active ? other.image : null,
    }];
  });
}

export async function claimForMember(id: string, memberId: string): Promise<ClaimView | null> {
  return isId(id) ? (await claimsOf(memberId, id))[0] ?? null : null;
}

/** For My Posts: what the host still has to answer, and what the guest is still waiting for. */
export async function openClaims(memberId: string, now = new Date()): Promise<ClaimView[]> {
  return (await claimsOf(memberId)).filter(claim => now.getTime() - claim.since.getTime() < PROMPT_DAYS * 86_400_000
    && (claim.asHost ? !claim.declinedByHost && (claim.state === "waiting" || claim.state === "team")
      : claim.state !== "confirmed" && claim.state !== "closed"));
}

export type ConfirmResult = { status: "confirmed"; arrangement: string; listingId: number | null }
  | { status: "missing" } | { status: "closed" } | { status: "overlap" } | { status: "move-out" };

/**
 * The host or our team says yes. The stay is recorded as if the host had done it, and the nights leave the offer.
 * The host can put the dates right first.
 */
export async function confirmClaim(id: string, by: { host: string } | "team", dates?: ClaimPeriod[]): Promise<ConfirmResult> {
  const [found] = isId(id) ? await getDb().select({ hostId: stayClaims.hostId }).from(stayClaims).where(eq(stayClaims.id, id)) : [];
  if (!found || (by !== "team" && by.host !== found.hostId)) return { status: "missing" };
  return withPostOwnerLock(found.hostId, async tx => {
    const [claim] = await tx.select().from(stayClaims).where(eq(stayClaims.id, id)).for("update");
    if (!claim) return { status: "missing" };
    const state = claimState(claim);
    if (state === "confirmed" && claim.arrangementId) return { status: "confirmed", arrangement: claim.arrangementId, listingId: claim.listingId };
    if (state === "closed" || (by === "team" && state !== "team")) return { status: "closed" };
    const [guest] = await tx.select({ id: users.id }).from(users)
      .where(and(eq(users.id, claim.guestId), eq(users.memberStatus, "member"), eq(users.isBanned, false)));
    if (!guest) return { status: "closed" };

    const [listing] = claim.listingId === null ? [] : await tx.select({ id: listings.id, hostId: listings.hostId, status: listings.status, fixedStayCents: listings.fixedStayCents,
      openEndedStartDay: listings.openEndedStartDay }).from(listings).where(eq(listings.id, claim.listingId)).for("update");
    const periods = dates ?? claim.periods;
    if (periods.some(period => period.endDay === null) && listing?.openEndedStartDay == null) return { status: "move-out" };

    if (listing) {
      const others = await tx.select({ guestId: stays.guestId, startsOn: stays.startsOn, endsOn: stays.endsOn, arrangement: stays.arrangementId }).from(stays)
        .where(and(eq(stays.listingId, listing.id), isNull(stays.cancelledAt), eq(stays.denied, false)));
      if (others.some(stay => stay.startsOn !== null && overlap([{ startDay: stay.startsOn, endDay: stay.endsOn }], periods))) return { status: "overlap" };
    }

    const today = todayInBerlin();
    const live = listing && (listing.status === "published" || listing.status === "paused") ? listing : null;
    const open = live && live.openEndedStartDay === null ? await openNights(tx, live.id, today) : [];
    const arrangement = randomUUID();
    const whole = periods.map(nights);
    for (const [index, period] of periods.entries()) {
      const stay = listing
        ? await recordStay(listing.id, claim.hostId, { kind: "member", id: claim.guestId }, period.endDay, tx, period.startDay, arrangement)
        : (await tx.insert(stays).values({ listingTitle: claim.listingTitle, hostId: claim.hostId, guestId: claim.guestId,
          startsOn: period.startDay, endsOn: period.endDay, arrangementId: arrangement }).returning({ id: stays.id }))[0].id;
      await holdOfferNights(tx, stay, coveredNights(open, whole[index]));
    }
    if (live && live.openEndedStartDay !== null) {
      if (periods.some(period => period.endDay === null || period.endDay > today)) await setListingStatus(live.id, claim.hostId, "taken", tx);
    } else if (live && whole.some(period => coveredNights(open, period).length)) {
      await bookOpenNights(tx, live, whole);
    }
    await tx.update(stayClaims).set({ periods, answer: "confirmed", answeredBy: by === "team" ? "team" : "host", answeredAt: new Date(), arrangementId: arrangement })
      .where(eq(stayClaims.id, id));
    // Our team has looked into it, so one of the two can't undo it by saying it never happened.
    if (by === "team") await tx.update(stays).set({ hqConfirmedAt: new Date() }).where(eq(stays.arrangementId, arrangement));
    return { status: "confirmed", arrangement, listingId: claim.listingId };
  });
}

async function openNights(tx: Tx, listingId: number, today: number) {
  return mergeBlocks(await tx.select({ startDay: availabilityBlocks.startDay, endDay: availabilityBlocks.endDay }).from(availabilityBlocks)
    .where(eq(availabilityBlocks.listingId, listingId))).filter(block => block.endDay > today);
}

/** The host says no. Repeating it is fine. */
export async function declineClaim(id: string, hostId: string) {
  if (!isId(id)) return false;
  const rows = await getSql()`UPDATE stay_claims SET answer='declined',answered_by='host',answered_at=now()
    WHERE id=${id} AND host_id=${hostId} AND answer IS NULL RETURNING id`;
  return rows.length > 0;
}

/** Our team couldn't confirm it. */
export async function closeClaim(id: string) {
  if (!isId(id)) return false;
  const rows = await getSql()`UPDATE stay_claims SET answer='declined',answered_by='team',answered_at=now()
    WHERE id=${id} AND team_asked_at IS NOT NULL AND answer IS DISTINCT FROM 'confirmed' AND answered_by IS DISTINCT FROM 'team' RETURNING id`;
  return rows.length > 0;
}

export async function askTeam(id: string, guestId: string, note: string) {
  if (!isId(id)) return false;
  return getDb().transaction(async tx => {
    const [claim] = await tx.select().from(stayClaims).where(and(eq(stayClaims.id, id), eq(stayClaims.guestId, guestId))).for("update");
    if (!claim || !canAskTeam(claim)) return false;
    await tx.update(stayClaims).set({ teamAskedAt: new Date(), teamNote: note || null }).where(eq(stayClaims.id, id));
    return true;
  });
}

/** The guest takes it back, for example because it was the wrong home. */
export async function withdrawClaim(id: string, guestId: string) {
  if (!isId(id)) return false;
  const rows = await getSql()`DELETE FROM stay_claims WHERE id=${id} AND guest_id=${guestId} AND answer IS DISTINCT FROM 'confirmed' RETURNING id`;
  return rows.length > 0;
}

/** For HQ: stays our team was asked about, oldest first. */
export async function claimsForTeam() {
  return getSql()<{ id: string; title: string; listing_id: number | null; periods: ClaimPeriod[]; declined: boolean; note: string | null; asked_at: Date;
    host_id: string; host: string | null; guest_id: string; guest: string | null; contacted: boolean }[]>`
    SELECT c.id,c.listing_title AS title,c.listing_id,c.periods,c.answer IS NOT NULL AS declined,c.team_note AS note,c.team_asked_at AS asked_at,
      c.host_id,h.name AS host,c.guest_id,g.name AS guest,
      EXISTS (SELECT 1 FROM contact_reveals r WHERE r.viewer_id=c.guest_id AND (r.listing_id=c.listing_id OR r.member_id=c.host_id)) AS contacted
    FROM stay_claims c JOIN users h ON h.id=c.host_id JOIN users g ON g.id=c.guest_id
    WHERE c.team_asked_at IS NOT NULL AND c.answer IS DISTINCT FROM 'confirmed' AND c.answered_by IS DISTINCT FROM 'team'
    ORDER BY c.team_asked_at`;
}
