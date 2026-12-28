/**
 * Private feedback after a stay (decided by Boris, 8 Dec 2026: "Only the
 * SimbaCasa team"). See docs/STAY_FEEDBACK.md.
 *
 * Once a stay with a member guest has ended, host and guest are each asked
 * "How did the stay with <name> go?": Great / Fine / Something wasn't right,
 * plus an optional note. Only admins ever read the answers: they are never
 * shown to the other person, on a profile or anywhere public.
 *
 *  - Asked from the move-out day (stays.ends_on) on; the bot reminds once,
 *    the day after.
 *  - One check-in per person and stay; it can be changed for 7 days.
 *  - "Something didn't feel right?" can be used at any time, as often as
 *    needed. Every message is kept, opens its own flag and tells the admins.
 *  - Not answered after 30 days: the prompt goes away quietly.
 *  - "Something wasn't right" opens a flag in /admin until an admin closes it,
 *    and the admins get a private bot message without names.
 *  - A closed concern goes after six months, or with either account. For a
 *    specific legal claim HQ can keep it longer, with a reason and a review day.
 *
 * The listing-based `reports` table can't hold this (it needs a listing, and
 * is unique per reporter and listing), so the flag lives on the feedback row.
 */
import { and, desc, eq, gt, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb, getSql } from "@/db";
import { stayFeedback, stays, users } from "@/db/schema";
import { concernOutcomes, HOLD_MAX_DAYS, HOLD_REASON_MAX, type ConcernOutcome } from "./concern-policy";
import { fromDayNumber, toDayNumber, todayInBerlin } from "./dates";
import { concernTopics, type ConcernTopic } from "./experience-questions";
import { stayForReview, type Person } from "./stays";

export const FEEDBACK_NOTE_MAX = 1000;
/** An answer can be changed for this long after it was first given. */
export const FEEDBACK_EDIT_DAYS = 7;
/** Unanswered, the prompt stays this many days after the move-out day. */
export const FEEDBACK_PROMPT_DAYS = 30;
/** The bot reminder goes out from the day after the stay, but never later than this. */
export const FEEDBACK_REMINDER_WINDOW_DAYS = 7;

export const MOODS = ["great", "fine", "not_right"] as const;
export type Mood = (typeof MOODS)[number];
export const MOOD_LABEL: Record<Mood, string> = {
  great: "Great",
  fine: "Fine",
  not_right: "Something wasn't right",
};

const DAY_MS = 86_400_000;

export function isMood(value: unknown): value is Mood {
  return typeof value === "string" && (MOODS as readonly string[]).includes(value);
}

/** Can a first answer be given today? From the move-out day, for 30 days. */
export function feedbackWindowOpen(endsOn: number | null, today: number): boolean {
  return endsOn !== null && today >= endsOn && today < endsOn + FEEDBACK_PROMPT_DAYS;
}

/** Can an answer given at `createdAt` still be changed? */
export function feedbackEditable(createdAt: Date, now: Date = new Date()): boolean {
  return now.getTime() - createdAt.getTime() < FEEDBACK_EDIT_DAYS * DAY_MS;
}

/** Trim a note; empty becomes null. Returns undefined if it's too long. */
export function cleanNote(note: unknown): string | null | undefined {
  if (note === undefined || note === null) return null;
  if (typeof note !== "string") return undefined;
  const t = note.trim();
  if (t.length > FEEDBACK_NOTE_MAX) return undefined;
  return t || null;
}

/**
 * Should the flag be open after this answer? A new "not right" opens it.
 * Staying on "not right" keeps whatever an admin did. Anything else closes it.
 */
export function nextFlagOpen(mood: Mood, previous: { mood: Mood; flagOpen: boolean } | null): boolean {
  if (mood !== "not_right") return false;
  if (previous?.mood === "not_right") return previous.flagOpen;
  return true;
}

export interface OwnFeedback { mood: Mood; note: string | null; createdAt: Date }

export interface FeedbackStay {
  id: number;
  listingTitle: string;
  endsOn: number | null;
  asHost: boolean;
  other: Person;
  /** This person's own answer, if they gave one. Never the other side's. */
  mine: OwnFeedback | null;
  /** Concerns this person already sent about the stay, oldest first. */
  earlier: OwnFeedback[];
  /** Can answer (or change the answer) now. */
  canAnswer: boolean;
}

async function ownFeedback(stayId: number, authorId: string, concern: boolean): Promise<OwnFeedback[]> {
  return getDb()
    .select({ mood: stayFeedback.mood, note: stayFeedback.note, createdAt: stayFeedback.createdAt })
    .from(stayFeedback)
    .where(and(eq(stayFeedback.stayId, stayId), eq(stayFeedback.authorId, authorId), eq(stayFeedback.concernOnly, concern)))
    .orderBy(stayFeedback.id);
}

/** A stay this person took part in, with a member guest, for the feedback page. */
export async function feedbackStay(stayId: number, userId: string, now: Date = new Date(), concern = false): Promise<FeedbackStay | null> {
  const stay = await stayForReview(stayId, userId);
  if (!stay) return null;
  const answers = await ownFeedback(stayId, userId, concern);
  if (concern) return { ...stay, mine: null, earlier: answers, canAnswer: true };
  const mine = answers[0] ?? null;
  const canAnswer = mine
    ? feedbackEditable(mine.createdAt, now)
    : feedbackWindowOpen(stay.endsOn, todayInBerlin(now));
  return { ...stay, mine, earlier: [], canAnswer };
}

/** Stays this person hasn't given feedback on yet and still can, newest first. */
export async function feedbackToGive(userId: string, now: Date = new Date()): Promise<FeedbackStay[]> {
  const today = todayInBerlin(now);
  const rows = await getDb()
    .select({ id: stays.id })
    .from(stays)
    .leftJoin(stayFeedback, and(eq(stayFeedback.stayId, stays.id), eq(stayFeedback.authorId, userId), eq(stayFeedback.concernOnly, false)))
    .where(and(
      isNotNull(stays.guestId),
      or(eq(stays.hostId, userId), eq(stays.guestId, userId)),
      isNull(stays.cancelledAt),
      isNull(stays.arrangementId),
      lte(stays.endsOn, today),
      gt(stays.endsOn, today - FEEDBACK_PROMPT_DAYS),
      isNull(stayFeedback.id),
    ))
    .orderBy(desc(stays.endsOn), desc(stays.id));
  const out: FeedbackStay[] = [];
  for (const r of rows) {
    const stay = await feedbackStay(r.id, userId, now);
    if (stay?.canAnswer) out.push(stay);
  }
  return out;
}

export type SaveResult =
  | { ok: true; id: number; flagOpened: boolean }
  | { ok: false; reason: "not_found" | "closed" };

/** Every concern is its own message. Pressing send twice doesn't make it two. */
async function saveConcern(stayId: number, authorId: string, role: "host" | "guest", note: string | null, now: Date): Promise<SaveResult> {
  return getDb().transaction(async tx => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`stay-concern:${stayId}:${authorId}`}, 0))`);
    const [same] = await tx.select({ id: stayFeedback.id }).from(stayFeedback).where(and(
      eq(stayFeedback.stayId, stayId), eq(stayFeedback.authorId, authorId), eq(stayFeedback.concernOnly, true),
      eq(stayFeedback.flagOpen, true), note === null ? isNull(stayFeedback.note) : eq(stayFeedback.note, note))).limit(1);
    if (same) return { ok: true, id: same.id, flagOpened: false };
    const [row] = await tx.insert(stayFeedback).values({
      stayId, authorId, role, mood: "not_right", note, createdAt: now, updatedAt: now, flagOpen: true, concernOnly: true,
    }).returning({ id: stayFeedback.id });
    return { ok: true, id: row.id, flagOpened: true };
  });
}

export interface ReviewConcern { topics: ConcernTopic[]; details: string; contact: boolean }

/** What someone tells only the team when they answer "No" in a review. It's a concern like any other. Null when there's nothing to send. */
export async function saveReviewConcern(arrangementId: string, userId: string, { topics, details, contact }: ReviewConcern, now: Date = new Date()): Promise<SaveResult | null> {
  if (!topics.length && !details && !contact) return null;
  const [stay] = await getDb().select({ id: stays.id, hostId: stays.hostId }).from(stays)
    .where(and(eq(stays.arrangementId, arrangementId), isNull(stays.cancelledAt), or(eq(stays.hostId, userId), eq(stays.guestId, userId))))
    .orderBy(stays.id).limit(1);
  if (!stay) return { ok: false, reason: "not_found" };
  const role = stay.hostId === userId ? "host" : "guest";
  const note = [
    topics.map(topic => concernTopics[topic][role]).join(" · "), details, contact && "Please get in touch with me.",
  ].filter(Boolean).join("\n\n");
  return saveConcern(stay.id, userId, role, note, now);
}

/** Save (or change) this person's check-in, or send a concern. */
export async function saveFeedback(
  stayId: number, userId: string, mood: Mood, note: string | null, now: Date = new Date(), concern = false,
): Promise<SaveResult> {
  const stay = await stayForReview(stayId, userId);
  if (!stay) return { ok: false, reason: "not_found" };
  if (concern) return saveConcern(stayId, userId, stay.asHost ? "host" : "guest", note, now);
  const db = getDb();
  const [previous] = await db
    .select({ id: stayFeedback.id, mood: stayFeedback.mood, flagOpen: stayFeedback.flagOpen, createdAt: stayFeedback.createdAt, kept: stayFeedback.keptDetails })
    .from(stayFeedback)
    .where(and(eq(stayFeedback.stayId, stayId), eq(stayFeedback.authorId, userId), eq(stayFeedback.concernOnly, false)))
    .limit(1);

  if (previous) {
    if (previous.kept?.hold || !feedbackEditable(previous.createdAt, now)) return { ok: false, reason: "closed" };
    const flagOpen = nextFlagOpen(mood, previous);
    const flagOpened = flagOpen && !previous.flagOpen && previous.mood !== "not_right";
    await db.update(stayFeedback).set({
      mood, note, updatedAt: now, flagOpen,
      ...(flagOpened ? { handledBy: null, handledAt: null } : {}),
    }).where(eq(stayFeedback.id, previous.id));
    return { ok: true, id: previous.id, flagOpened };
  }

  if (!feedbackWindowOpen(stay.endsOn, todayInBerlin(now))) return { ok: false, reason: "closed" };
  const flagOpen = nextFlagOpen(mood, null);
  const [row] = await db.insert(stayFeedback).values({
    stayId, authorId: userId, role: stay.asHost ? "host" : "guest",
    mood, note, createdAt: now, updatedAt: now, flagOpen,
  }).onConflictDoNothing().returning({ id: stayFeedback.id });
  // Two submits at once: the first one wins, the second is treated as an edit.
  if (!row) return saveFeedback(stayId, userId, mood, note, now);
  return { ok: true, id: row.id, flagOpened: flagOpen };
}

/* ------------------------------------------------------------------ admin */

export interface FeedbackForAdmin {
  id: number;
  /** Null once the host's account is deleted. */
  stayId: number | null;
  listingId: number | null;
  listingTitle: string;
  startsOn: number | null;
  endsOn: number | null;
  cancelled: boolean;
  role: "host" | "guest";
  mood: Mood;
  note: string | null;
  createdAt: Date;
  updatedAt: Date;
  flagOpen: boolean;
  handledAt: Date | null;
  handledByName: string | null;
  /** Kept for a legal claim. `due` once its review day has come. */
  hold: { reason: string; until: string; due: boolean } | null;
  /** An account behind it is deleted, so closing it deletes it. */
  accountGone: boolean;
  /** Null once their account is deleted. */
  author: { id: string; name: string | null } | null;
  /** Without an id, their account is deleted and only the name on a concern is left. */
  other: { id: string | null; name: string | null };
}

/** A concern kept for a legal claim whose review day has come. */
const holdDue = (now: Date) => sql`coalesce(${stayFeedback.keptDetails}->'hold'->>'until' <= ${fromDayNumber(todayInBerlin(now))}, false)`;

/** All feedback, newest first, with whatever waits for the team on top. Admins only: callers must check hqCanReadConcerns. */
export async function feedbackForAdmin(limit = 200, now = new Date()): Promise<FeedbackForAdmin[]> {
  const today = fromDayNumber(todayInBerlin(now));
  const author = alias(users, "author");
  const host = alias(users, "host");
  const guest = alias(users, "guest");
  const handler = alias(users, "handler");
  const kept = alias(users, "kept");
  const rows = await getDb()
    .select({
      id: stayFeedback.id, stayId: stays.id, listingId: stays.listingId, listingTitle: stays.listingTitle,
      startsOn: stays.startsOn, endsOn: stays.endsOn, cancelledAt: stays.cancelledAt, kept: stayFeedback.keptDetails,
      role: stayFeedback.role, mood: stayFeedback.mood, note: stayFeedback.note,
      createdAt: stayFeedback.createdAt, updatedAt: stayFeedback.updatedAt,
      flagOpen: stayFeedback.flagOpen, handledAt: stayFeedback.handledAt, handledByName: handler.name,
      authorId: author.id, authorName: author.name,
      hostId: host.id, hostName: host.name, guestId: guest.id, guestName: guest.name, keptId: kept.id, keptName: kept.name,
    })
    .from(stayFeedback)
    .leftJoin(stays, eq(stays.id, stayFeedback.stayId))
    .leftJoin(author, eq(author.id, stayFeedback.authorId))
    .leftJoin(host, eq(host.id, stays.hostId))
    .leftJoin(guest, eq(guest.id, stays.guestId))
    .leftJoin(kept, sql`${kept.id} = ${stayFeedback.keptDetails}->>'aboutId'`)
    .leftJoin(handler, eq(handler.id, stayFeedback.handledBy))
    .orderBy(desc(stayFeedback.flagOpen), desc(holdDue(now)), desc(stayFeedback.createdAt), desc(stayFeedback.id))
    .limit(limit);
  return rows.map((r) => {
    const about = r.role === "host" ? { id: r.guestId, name: r.guestName } : { id: r.hostId, name: r.hostName };
    return {
      id: r.id, stayId: r.stayId, listingId: r.listingId, listingTitle: r.listingTitle ?? r.kept?.title ?? "A home",
      hold: r.kept?.hold ? { ...r.kept.hold, due: r.kept.hold.until <= today } : null, accountGone: Boolean(r.kept?.title),
      startsOn: r.startsOn ?? r.kept?.startsOn ?? null, endsOn: r.endsOn ?? r.kept?.endsOn ?? null,
      cancelled: r.stayId === null ? Boolean(r.kept?.cancelled) : r.cancelledAt !== null,
      role: r.role, mood: r.mood, note: r.note,
      createdAt: r.createdAt, updatedAt: r.updatedAt, flagOpen: r.flagOpen,
      handledAt: r.handledAt, handledByName: r.handledByName,
      author: r.authorId === null ? null : { id: r.authorId, name: r.authorName },
      other: about.id !== null ? about : r.keptId !== null ? { id: r.keptId, name: r.keptName } : { id: null, name: r.kept?.about ?? null },
    };
  });
}

/** What waits for the team under Support & Reports in HQ. */
export async function openSupportCounts(): Promise<{ support: number; reports: number; feedback: number; stays: number }> {
  const [row] = await getSql()<{ support: number; reports: number; feedback: number; stays: number }[]>`SELECT
    (SELECT count(*)::int FROM support_requests WHERE status='new' AND topic<>'feedback') AS support,
    (SELECT count(*)::int FROM reports WHERE status='open') AS reports,
    (SELECT count(*)::int FROM support_requests WHERE status='new' AND topic='feedback') AS feedback,
    (SELECT count(*)::int FROM stay_feedback WHERE flag_open OR kept_details->'hold'->>'until' <= ${fromDayNumber(todayInBerlin())}) AS stays`;
  return row;
}

/**
 * Closing a concern. It then goes after six months, or right away if an account behind it is already
 * deleted. Returns null if there was no open one.
 */
export async function markFeedbackHandled(id: number, adminId: string, now: Date = new Date()): Promise<"closed" | "deleted" | null> {
  return getDb().transaction(async tx => {
    const [row] = await tx.update(stayFeedback)
      .set({ flagOpen: false, handledBy: adminId, handledAt: now })
      .where(and(eq(stayFeedback.id, id), eq(stayFeedback.flagOpen, true)))
      .returning({ kept: stayFeedback.keptDetails });
    if (!row) return null;
    if (!row.kept?.title || row.kept.hold) return "closed";
    await tx.delete(stayFeedback).where(eq(stayFeedback.id, id));
    return "deleted";
  });
}

/** Closes a concern but keeps it for a specific legal claim until a person looks at it again. Also moves the review day. */
export async function holdConcern(id: number, adminId: string, reason: string, until: string, now: Date = new Date()): Promise<boolean> {
  const rows = await getDb().update(stayFeedback).set({
    keptDetails: sql`coalesce(${stayFeedback.keptDetails}, '{}') || jsonb_build_object('hold', jsonb_build_object('reason', ${reason}::text, 'until', ${until}::text))`,
    flagOpen: false, handledBy: adminId, handledAt: sql`coalesce(${stayFeedback.handledAt}, ${now.toISOString()}::timestamptz)`,
  }).where(and(eq(stayFeedback.id, id), eq(stayFeedback.mood, "not_right"))).returning({ id: stayFeedback.id });
  return rows.length > 0;
}

/** The claim is over: the usual six months from closing apply again, or none if an account behind it is deleted. */
export async function releaseConcern(id: number): Promise<"closed" | "deleted" | null> {
  return getDb().transaction(async tx => {
    const [row] = await tx.update(stayFeedback)
      .set({ keptDetails: sql`nullif(${stayFeedback.keptDetails} - 'hold', '{}')` })
      .where(and(eq(stayFeedback.id, id), sql`${stayFeedback.keptDetails}->'hold' IS NOT NULL`))
      .returning({ kept: stayFeedback.keptDetails });
    if (!row) return null;
    if (!row.kept?.title) return "closed";
    await tx.delete(stayFeedback).where(eq(stayFeedback.id, id));
    return "deleted";
  });
}

export const isConcernOutcome = (value: unknown): value is ConcernOutcome => typeof value === "string" && Object.hasOwn(concernOutcomes, value);

/** A reason and a review day within the next year, or null. */
export function cleanHold(reason: unknown, until: unknown, now: Date = new Date()): { reason: string; until: string } | null {
  if (typeof reason !== "string" || typeof until !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(until)) return null;
  const why = reason.trim();
  const real = new Date(`${until}T00:00:00Z`);
  if (!why || why.length > HOLD_REASON_MAX || Number.isNaN(real.getTime()) || real.toISOString().slice(0, 10) !== until) return null;
  const day = toDayNumber(until), today = todayInBerlin(now);
  if (day <= today || day > today + HOLD_MAX_DAYS) return null;
  return { reason: why, until };
}

/* -------------------------------------------------------------- reminders */

export interface FeedbackReminder { stayId: number; userId: string; listingTitle: string; otherName: string | null }

/**
 * People to remind (once, by the daily job): the stay ended at least a day
 * ago and at most a week ago, and they haven't answered. Who can actually be
 * messaged, and whether they already were, is checked by member-notices.
 */
export async function feedbackRemindersDue(today: number): Promise<FeedbackReminder[]> {
  const host = alias(users, "host");
  const guest = alias(users, "guest");
  const rows = await getDb()
    .select({
      stayId: stays.id, listingTitle: stays.listingTitle,
      hostId: stays.hostId, hostName: host.name, guestId: stays.guestId, guestName: guest.name,
    })
    .from(stays)
    .innerJoin(host, eq(host.id, stays.hostId))
    .innerJoin(guest, eq(guest.id, stays.guestId))
    .where(and(
      isNull(stays.cancelledAt),
      isNull(stays.arrangementId),
      lte(stays.endsOn, today - 1),
      gt(stays.endsOn, today - 1 - FEEDBACK_REMINDER_WINDOW_DAYS),
    ))
    .orderBy(stays.id);
  if (rows.length === 0) return [];
  const answered = await getDb().select({ stayId: stayFeedback.stayId, authorId: stayFeedback.authorId })
    .from(stayFeedback)
    .where(and(eq(stayFeedback.concernOnly, false),
      sql`${stayFeedback.stayId} IN (${sql.join(rows.map((r) => sql`${r.stayId}`), sql`, `)})`));
  const done = new Set(answered.map((a) => `${a.stayId} ${a.authorId}`));
  const out: FeedbackReminder[] = [];
  for (const r of rows) {
    if (!done.has(`${r.stayId} ${r.hostId}`)) {
      out.push({ stayId: r.stayId, userId: r.hostId, listingTitle: r.listingTitle, otherName: r.guestName });
    }
    if (r.guestId && !done.has(`${r.stayId} ${r.guestId}`)) {
      out.push({ stayId: r.stayId, userId: r.guestId, listingTitle: r.listingTitle, otherName: r.hostName });
    }
  }
  return out;
}
