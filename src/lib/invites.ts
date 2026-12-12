/**
 * Joining SimbaCasa.
 *
 * Every member has one personal invite link, /join/<code>, permanent and
 * reusable. A friend who opens it signs in with Telegram and asks to join;
 * we record whose link it was, and an admin approves or rejects them. So for
 * every member we know who vouched for them, which is what an admin needs
 * when there's a problem with someone.
 *
 * Confirmed Telegram group members join through onboarding without an invitation.
 */
import { randomInt } from "node:crypto";
import { and, count, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { users, type User } from "@/db/schema";

/** Unambiguous characters: no 0/O, 1/l/I. */
const ALPHABET = "23456789abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
const CODE_LENGTH = 12;

/** Random and long enough that links can't be guessed or forged. */
export function newInviteCode(): string {
  return Array.from({ length: CODE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
}

export function inviteUrl(code: string): string {
  const base = (process.env.BETTER_AUTH_URL ?? "http://localhost:4000").replace(/\/$/, "");
  return `${base}/join/${code}`;
}

/** Read or atomically replace an approved member's personal link. */
export async function personalInviteCode(userId: string, replace = false): Promise<string | null> {
  const db = getDb();
  const eligible = and(eq(users.id, userId), eq(users.memberStatus, "member"),
    eq(users.isBanned, false), eq(users.invitationsDisabled, false));
  for (let attempt = 0; attempt < 3; attempt++) {
    if (!replace) {
      const [current] = await db.select({ code: users.inviteCode }).from(users).where(eligible);
      if (!current || current.code) return current?.code ?? null;
    }
    try {
      const [saved] = await db.update(users).set({ inviteCode: newInviteCode() })
        .where(replace ? eligible : and(eligible, isNull(users.inviteCode)))
        .returning({ code: users.inviteCode });
      if (saved || replace) return saved?.code ?? null;
    } catch (error) {
      if ((error as { cause?: { code?: string } }).cause?.code !== "23505") throw error;
    }
  }
  throw new Error("Couldn’t create an invitation link.");
}

export async function setPersonalInvitationsDisabled(userId: string, disabled: boolean) {
  await getDb().update(users)
    .set(disabled ? { invitationsDisabled: true, inviteCode: null } : { invitationsDisabled: false })
    .where(eq(users.id, userId));
}

export async function invitationHistory(userId: string) {
  return getDb().select({ date: users.createdAt, status: users.memberStatus, completed: users.onboardingCompletedAt })
    .from(users).where(eq(users.invitedById, userId)).orderBy(desc(users.createdAt));
}

/** Who a code belongs to, if they can still invite people. */
export async function findInviter(code: string) {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(code)) return null;
  const [row] = await getDb()
    .select({ id: users.id, name: users.name, image: users.image, isBanned: users.isBanned,
      memberStatus: users.memberStatus })
    .from(users).where(and(eq(users.inviteCode, code), eq(users.invitationsDisabled, false))).limit(1);
  // A banned or removed member's link stops working.
  if (!row || row.isBanned || row.memberStatus !== "member") return null;
  return row;
}

/** Approve or reject someone waiting to join. */
export async function reviewJoinRequest(
  userId: string, decision: "member" | "rejected", adminId: string,
): Promise<boolean> {
  const rows = await getDb().update(users).set({
    memberStatus: decision, reviewedById: adminId, reviewedAt: new Date(), updatedAt: new Date(),
  }).where(and(eq(users.id, userId), eq(users.memberStatus, "pending"), isNull(users.invitedById)))
    .returning({ id: users.id });
  return rows.length > 0;
}

/** How many people joined through this member's link, and how many got in. */
export async function inviteStats(userId: string) {
  const rows = await getDb()
    .select({ status: users.memberStatus, n: count() })
    .from(users)
    .where(and(eq(users.invitedById, userId), isNotNull(users.joinRequestedAt)))
    .groupBy(users.memberStatus);
  const by = Object.fromEntries(rows.map((r) => [r.status, Number(r.n)]));
  return {
    invited: rows.reduce((sum, r) => sum + Number(r.n), 0),
    approved: by.member ?? 0,
    rejected: by.rejected ?? 0,
    pending: by.pending ?? 0,
  };
}
