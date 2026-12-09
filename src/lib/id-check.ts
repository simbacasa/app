/**
 * The ID check: SimbaCasa's own, done by an admin.
 *
 * A member uploads a photo of their ID and a selfie; an admin compares them
 * by eye and marks the person checked or not. Then both photos are deleted.
 * All we keep is the result, when, and which admin did it: we don't need the
 * document once we know who the person is, so we don't hold on to it.
 *
 * Photos are stored separately and read only through the authenticated admin
 * route, which logs every successful read. Upload keys are scoped to members.
 */
import { and, eq, gt, isNotNull, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { idCheckViews, users, type User } from "@/db/schema";
import { isOwnIdCheckKey } from "./photos";
import { deleteIdPhoto, idPhotoContentType, idPhotoSize, openIdPhoto } from "./id-photo-storage";

import { idPhotoCutoff, MAX_ID_PHOTO_BYTES, MAX_ID_PHOTO_MB } from "./id-check-policy";

import { onboardingReturnPath } from "./onboarding-return";
import { canSubmitIdentity } from "./onboarding-progress";

const submittedAt = sql<string>`coalesce(${users.idSubmittedAt}, ${users.updatedAt})`;

export async function submitIdCheck(
  user: User, docKey: string, selfieKey: string, next?: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (user.idCheckStatus === "verified") return { ok: false, message: "Your ID is already checked." };
  if (!isOwnIdCheckKey(user.id, docKey) || !isOwnIdCheckKey(user.id, selfieKey) || docKey === selfieKey) {
    return { ok: false, message: "Upload both photos again." };
  }
  return getDb().transaction(async (tx) => {
    const [person] = await tx.select().from(users).where(eq(users.id, user.id)).for("update");
    if (!person || !canSubmitIdentity(person) || person.idCheckStatus === "verified") {
      return { ok: false, message: "This account cannot submit another ID check." };
    }
    // A retry of the same submission keeps its original retention deadline.
    if (person.idCheckStatus === "submitted" && person.idDocKey === docKey && person.idSelfieKey === selfieKey) {
      return { ok: true };
    }

    const sizes = await Promise.all([idPhotoSize(docKey), idPhotoSize(selfieKey)]);
    if (sizes.some((size) => size === null)) return { ok: false, message: "Upload both photos again." };
    const previous = [person.idDocKey, person.idSelfieKey];
    if (sizes.some((size) => size! > MAX_ID_PHOTO_BYTES)) {
      await Promise.all([docKey, selfieKey].filter((key) => !previous.includes(key)).map(deleteIdPhoto));
      return { ok: false, message: `Each photo must be ${MAX_ID_PHOTO_MB} MB or smaller.` };
    }
    if (previous.includes(docKey) || previous.includes(selfieKey)) {
      return { ok: false, message: "Upload two new photos to replace your submission." };
    }

    await deleteIdPhotos(person);
    const now = new Date();
    await tx.update(users).set({
      idCheckStatus: "submitted", idDocKey: docKey, idSelfieKey: selfieKey,
      onboardingReturnPath: onboardingReturnPath(next) ?? person.onboardingReturnPath,
      ...(person.memberStatus === "pending" ? { joinRequestedAt: person.joinRequestedAt ?? now } : {}),
      idSubmittedAt: now, updatedAt: now,
    }).where(eq(users.id, user.id));
    return { ok: true };
  });
}

/** Mark someone checked (or not), and delete their photos either way. */
export async function reviewIdCheck(
  userId: string, decision: "verified" | "rejected", adminId: string,
): Promise<boolean> {
  return getDb().transaction(async (tx) => {
    const [person] = await tx.select().from(users)
      .where(and(eq(users.id, userId), eq(users.idCheckStatus, "submitted"),
        gt(submittedAt, idPhotoCutoff().toISOString()))).for("update");
    if (!person || !canSubmitIdentity(person)) return false;
    await deleteIdPhotos(person);
    const now = new Date();
    await tx.update(users).set({
      idCheckStatus: decision, idDocKey: null, idSelfieKey: null,
      idCheckedAt: now, idCheckedById: adminId, updatedAt: now,
      ...(decision === "verified" ? {
        onboardingCompletedAt: person.onboardingCompletedAt ?? now,
        ...(person.memberStatus === "pending" ? {
          memberStatus: "member" as const, reviewedById: adminId, reviewedAt: now,
        } : {}),
      } : {}),
    }).where(eq(users.id, userId));
    return true;
  });
}

/** Expired checks leave the queue immediately. Failed deletes are retried by the next run. */
export async function expirePendingIdChecks(now = new Date()) {
  const cutoff = idPhotoCutoff(now).toISOString();
  const stale = and(eq(users.idCheckStatus, "submitted"), lte(submittedAt, cutoff));
  const db = getDb();
  const candidates = await db.select({ id: users.id }).from(users).where(stale);
  let expired = 0;
  let failed = 0;
  for (const { id } of candidates) {
    try {
      const removed = await db.transaction(async (tx) => {
        const [person] = await tx.select().from(users)
          .where(and(eq(users.id, id), stale)).for("update");
        if (!person) return false;
        await deleteIdPhotos(person);
        await tx.update(users).set({
          idCheckStatus: "none", idDocKey: null, idSelfieKey: null,
          idSubmittedAt: null, updatedAt: now,
        }).where(eq(users.id, id));
        return true;
      });
      if (removed) expired++;
    } catch {
      failed++;
      console.warn("An expired ID submission could not be deleted and will be retried.");
    }
  }
  return { expired, failed };
}

async function deleteIdPhotos(person: Pick<User, "idDocKey" | "idSelfieKey">) {
  for (const key of [person.idDocKey, person.idSelfieKey]) {
    if (key) await deleteIdPhoto(key);
  }
}

/** Queue metadata only. The admin endpoint authenticates and logs each photo read. */
export async function pendingIdChecks() {
  const rows = await getDb().select({
    id: users.id, name: users.name, telegramHandle: users.telegramHandle, idSubmittedAt: users.idSubmittedAt,
    applicationProfile: users.applicationProfile, memberStatus: users.memberStatus,
    inviterName: sql<string | null>`(SELECT inviter.name FROM users inviter WHERE inviter.id = ${users.invitedById})`,
  }).from(users)
    .where(and(eq(users.idCheckStatus, "submitted"), isNotNull(users.idDocKey), isNotNull(users.idSelfieKey),
      gt(submittedAt, idPhotoCutoff().toISOString())))
    .orderBy(users.idSubmittedAt);
  return rows.map((row) => {
    const url = `/api/admin/id-photos/${encodeURIComponent(row.id)}`;
    return { ...row, docUrl: `${url}/doc`, selfieUrl: `${url}/selfie` };
  });
}

/** The route verifies admin access before calling this. */
export async function readPendingIdPhoto(adminId: string, userId: string, slot: "doc" | "selfie") {
  return getDb().transaction(async (tx) => {
    const [submission] = await tx.select({ key: slot === "doc" ? users.idDocKey : users.idSelfieKey })
      .from(users).where(and(eq(users.id, userId), eq(users.idCheckStatus, "submitted"),
        gt(submittedAt, idPhotoCutoff().toISOString()))).for("share");
    if (!submission?.key) return null;
    const contentType = idPhotoContentType(submission.key);
    if (!contentType) return null;
    const body = await openIdPhoto(submission.key);
    if (!body) return null;
    try {
      await tx.insert(idCheckViews).values({ adminId, subjectId: userId });
    } catch (error) {
      if (body instanceof ReadableStream) await body.cancel().catch(() => undefined);
      throw error;
    }
    return { body, contentType };
  });
}
