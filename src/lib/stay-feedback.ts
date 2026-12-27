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
 *  - One answer per person and stay; it can be changed for 7 days.
 *  - Not answered after 30 days: the prompt goes away quietly.
 *  - "Something wasn't right" opens a flag in /admin until an admin marks it
 *    handled, and the admins get a private bot message.
 *
 * The listing-based `reports` table can't hold this (it needs a listing, and
 * is unique per reporter and listing), so the flag lives on the feedback row.
 */
import { and, desc, eq, gt, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb, getSql } from "@/db";
import { stayFeedback, stays, users } from "@/db/schema";
import { todayInBerlin } from "./dates";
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
  /** Can answer (or change the answer) now. */
  canAnswer: boolean;
}

async function ownFeedback(stayId: number, authorId: string, concern = false): Promise<OwnFeedback | null> {
  const [row] = await getDb()
    .select({ mood: stayFeedback.mood, note: stayFeedback.note, createdAt: stayFeedback.createdAt })
    .from(stayFeedback)
    .where(and(eq(stayFeedback.stayId, stayId), eq(stayFeedback.authorId, authorId), eq(stayFeedback.concernOnly, concern)))
    .limit(1);
  return row ?? null;
}

/** A stay this person took part in, with a member guest, for the feedback page. */
export async function feedbackStay(stayId: number, userId: string, now: Date = new Date(), concern = false): Promise<FeedbackStay | null> {
  const stay = await stayForReview(stayId, userId);
  if (!stay) return null;
  const mine = await ownFeedback(stayId, userId, concern);
  const canAnswer = mine
    ? feedbackEditable(mine.createdAt, now)
    : concern || feedbackWindowOpen(stay.endsOn, todayInBerlin(now));
  return { ...stay, mine, canAnswer };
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

/** Save (or change) this person's answer. */
export async function saveFeedback(
  stayId: number, userId: string, mood: Mood, note: string | null, now: Date = new Date(), concern = false,
): Promise<SaveResult> {
  const stay = await stayForReview(stayId, userId);
  if (!stay) return { ok: false, reason: "not_found" };
  const db = getDb();
  const [previous] = await db
    .select({ id: stayFeedback.id, mood: stayFeedback.mood, flagOpen: stayFeedback.flagOpen, createdAt: stayFeedback.createdAt })
    .from(stayFeedback)
    .where(and(eq(stayFeedback.stayId, stayId), eq(stayFeedback.authorId, userId), eq(stayFeedback.concernOnly, concern)))
    .limit(1);

  if (previous) {
    if (!feedbackEditable(previous.createdAt, now)) return { ok: false, reason: "closed" };
    const flagOpen = nextFlagOpen(mood, previous);
    const flagOpened = flagOpen && !previous.flagOpen && previous.mood !== "not_right";
    await db.update(stayFeedback).set({
      mood, note, updatedAt: now, flagOpen,
      ...(flagOpened ? { handledBy: null, handledAt: null } : {}),
    }).where(eq(stayFeedback.id, previous.id));
    return { ok: true, id: previous.id, flagOpened };
  }

  if (!concern && !feedbackWindowOpen(stay.endsOn, todayInBerlin(now))) return { ok: false, reason: "closed" };
  const flagOpen = nextFlagOpen(mood, null);
  const [row] = await db.insert(stayFeedback).values({
    stayId, authorId: userId, role: stay.asHost ? "host" : "guest",
    mood, note, createdAt: now, updatedAt: now, flagOpen, concernOnly: concern,
  }).onConflictDoNothing().returning({ id: stayFeedback.id });
  // Two submits at once: the first one wins, the second is treated as an edit.
  if (!row) return saveFeedback(stayId, userId, mood, note, now, concern);
  return { ok: true, id: row.id, flagOpened: flagOpen };
}

/* ------------------------------------------------------------------ admin */

export interface FeedbackForAdmin {
  id: number;
  stayId: number;
  listingId: number | null;
  listingTitle: string;
  startsOn: number | null;
  endsOn: number | null;
  role: "host" | "guest";
  mood: Mood;
  note: string | null;
  createdAt: Date;
  updatedAt: Date;
  flagOpen: boolean;
  handledAt: Date | null;
  handledByName: string | null;
  author: { id: string; name: string | null };
  other: { id: string; name: string | null } | null;
}

/** All feedback, newest first. Admins only: callers must check. */
export async function feedbackForAdmin(limit = 200): Promise<FeedbackForAdmin[]> {
  const author = alias(users, "author");
  const host = alias(users, "host");
  const guest = alias(users, "guest");
  const handler = alias(users, "handler");
  const rows = await getDb()
    .select({
      id: stayFeedback.id, stayId: stays.id, listingId: stays.listingId, listingTitle: stays.listingTitle,
      startsOn: stays.startsOn, endsOn: stays.endsOn,
      role: stayFeedback.role, mood: stayFeedback.mood, note: stayFeedback.note,
      createdAt: stayFeedback.createdAt, updatedAt: stayFeedback.updatedAt,
      flagOpen: stayFeedback.flagOpen, handledAt: stayFeedback.handledAt, handledByName: handler.name,
      authorId: author.id, authorName: author.name,
      hostId: host.id, hostName: host.name, guestId: guest.id, guestName: guest.name,
    })
    .from(stayFeedback)
    .innerJoin(stays, eq(stays.id, stayFeedback.stayId))
    .innerJoin(author, eq(author.id, stayFeedback.authorId))
    .innerJoin(host, eq(host.id, stays.hostId))
    .leftJoin(guest, eq(guest.id, stays.guestId))
    .leftJoin(handler, eq(handler.id, stayFeedback.handledBy))
    .orderBy(desc(stayFeedback.flagOpen), desc(stayFeedback.createdAt), desc(stayFeedback.id))
    .limit(limit);
  return rows.map((r) => {
    const asHost = r.role === "host";
    const other = asHost
      ? (r.guestId ? { id: r.guestId, name: r.guestName } : null)
      : { id: r.hostId, name: r.hostName };
    return {
      id: r.id, stayId: r.stayId, listingId: r.listingId, listingTitle: r.listingTitle,
      startsOn: r.startsOn, endsOn: r.endsOn, role: r.role, mood: r.mood, note: r.note,
      createdAt: r.createdAt, updatedAt: r.updatedAt, flagOpen: r.flagOpen,
      handledAt: r.handledAt, handledByName: r.handledByName,
      author: { id: r.authorId, name: r.authorName }, other,
    };
  });
}

/** What waits for the team under Support & Reports in HQ. */
export async function openSupportCounts(): Promise<{ support: number; reports: number; feedback: number; stays: number }> {
  const [row] = await getSql()<{ support: number; reports: number; feedback: number; stays: number }[]>`SELECT
    (SELECT count(*)::int FROM support_requests WHERE status='new' AND topic<>'feedback') AS support,
    (SELECT count(*)::int FROM reports WHERE status='open') AS reports,
    (SELECT count(*)::int FROM support_requests WHERE status='new' AND topic='feedback') AS feedback,
    (SELECT count(*)::int FROM stay_feedback WHERE flag_open) AS stays`;
  return row;
}

/** An admin looked into a "not right" answer. Returns false if there was no open flag. */
export async function markFeedbackHandled(id: number, adminId: string, now: Date = new Date()): Promise<boolean> {
  const rows = await getDb().update(stayFeedback)
    .set({ flagOpen: false, handledBy: adminId, handledAt: now })
    .where(and(eq(stayFeedback.id, id), eq(stayFeedback.flagOpen, true)))
    .returning({ id: stayFeedback.id });
  return rows.length > 0;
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
