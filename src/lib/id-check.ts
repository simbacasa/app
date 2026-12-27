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
import { and, count, eq, gt, isNotNull, isNull, like, lte, ne, notLike, or, sql } from "drizzle-orm";
import { getDb, getServiceDb } from "@/db";
import { botNotices, deletionCleanup, idCheckViews, identityCodes, users, type User } from "@/db/schema";
import { isLocalIdPhotoKey, isOwnIdCheckKey } from "./photos";
import { idPhotoContentType, idPhotoSize, openIdPhoto } from "./id-photo-storage";

import { MAX_ID_PHOTO_BYTES, MAX_ID_PHOTO_MB } from "./id-check-policy";

import { onboardingReturnPath } from "./onboarding-return";
import { accountEmailNeeded, canSubmitIdentity } from "./onboarding-progress";

const pendingEvidenceAge = 7 * 24 * 60 * 60 * 1000;
const cleanupAlertAge = 24 * 60 * 60 * 1000;
// Stripe confirms a deletion it has accepted within four days.
const stripeDeletionAge = 4 * 24 * 60 * 60 * 1000;

type IdentityTransaction = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

async function queueEvidenceCleanup(tx: IdentityTransaction, keys: (string | null)[]) {
  const refs = [...new Set(keys.filter((key): key is string => Boolean(key)))];
  if (!refs.length) return [];
  const tasks = await tx.insert(deletionCleanup).values(refs.map(ref => ({
    kind: "r2_object" as const, bucket: "id" as const, ref,
  }))).returning({ id: deletionCleanup.id });
  return tasks.map(task => task.id);
}

async function startEvidenceCleanup(ids: number[]) {
  if (!ids.length) return;
  try {
    const { processDeletionCleanup } = await import("./account-deletion");
    await processDeletionCleanup(ids);
  } catch {
    console.warn("Verification photo cleanup remains queued for retry.");
  }
}

function olderThanPendingWindow(now: Date) {
  return new Date(now.getTime() - pendingEvidenceAge);
}

function expiredSubmissions(now: Date) {
  return and(eq(users.idCheckStatus, "submitted"),
    or(isNull(users.idSubmittedAt), lte(users.idSubmittedAt, olderThanPendingWindow(now))));
}

/** Notes that someone still has to hear about their photos. The message itself gets its own record once sent. */
const photosExpiredNotice = (at: Date) => `id-photos-expired:${at.toISOString()}`;

/** People whose photos were deleted unchecked since then, who haven't started another check. */
export async function peopleWithExpiredIdPhotos(since: Date) {
  return getDb().select({ userId: users.id, noticeKey: botNotices.noticeKey }).from(botNotices)
    .innerJoin(users, eq(users.id, botNotices.userId))
    .where(and(like(botNotices.noticeKey, "id-photos-expired:%"), notLike(botNotices.noticeKey, "%:message"), gt(botNotices.createdAt, since),
      eq(users.idCheckStatus, "none"), eq(users.isBanned, false), ne(users.memberStatus, "rejected")));
}

export async function expirePendingIdentityEvidence(now = new Date()) {
  const db = getDb();
  const candidates = await db.select({ id: users.id }).from(users).where(expiredSubmissions(now));
  let expired = 0;
  for (const candidate of candidates) {
    const result = await db.transaction(async tx => {
      const [person] = await tx.select().from(users)
        .where(and(eq(users.id, candidate.id), expiredSubmissions(now))).for("update");
      if (!person) return false;
      await queueEvidenceCleanup(tx, [person.idDocKey, person.idSelfieKey]);
      await tx.update(users).set({ idCheckStatus: "none", idDocKey: null, idSelfieKey: null, idSubmittedAt: null, updatedAt: now })
        .where(eq(users.id, person.id));
      // retryApplicationNews tells them, later in the same daily run.
      await tx.insert(botNotices).values({ userId: person.id, noticeKey: photosExpiredNotice(now), outcome: "sending", createdAt: now });
      return true;
    });
    if (result) expired++;
  }
  return expired;
}

export async function withdrawPendingIdentityEvidence(userId: string) {
  const ids = await getDb().transaction(async tx => {
    const [person] = await tx.select().from(users).where(and(eq(users.id, userId), eq(users.idCheckStatus, "submitted"))).for("update");
    if (!person) return [];
    const tasks = await queueEvidenceCleanup(tx, [person.idDocKey, person.idSelfieKey]);
    await tx.update(users).set({ idCheckStatus: "none", idDocKey: null, idSelfieKey: null, idSubmittedAt: null, updatedAt: new Date() })
      .where(eq(users.id, userId));
    return tasks;
  });
  await startEvidenceCleanup(ids);
}

export async function overdueIdentityCleanupCount(now = new Date()) {
  const [result] = await getDb().select({ total: count() }).from(deletionCleanup)
    .where(and(or(eq(deletionCleanup.bucket, "id"), eq(deletionCleanup.kind, "didit_sandbox"), eq(deletionCleanup.kind, "stripe_identity_sandbox")), isNull(deletionCleanup.doneAt),
      or(and(isNull(deletionCleanup.providerRequestedAt), lte(deletionCleanup.createdAt, new Date(now.getTime() - cleanupAlertAge))),
        lte(deletionCleanup.providerRequestedAt, new Date(now.getTime() - stripeDeletionAge)))));
  return result.total;
}

export async function submitIdCheck(
  user: User, docKey: string, selfieKey: string, next?: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (user.idCheckStatus === "verified") return { ok: false, message: "Your ID is already checked." };
  if (!isOwnIdCheckKey(user.id, docKey) || !isOwnIdCheckKey(user.id, selfieKey) || docKey === selfieKey) {
    return { ok: false, message: "Upload both photos again." };
  }
  let cleanup: number[] = [];
  const outcome = await getServiceDb().transaction(async (tx): Promise<{ ok: true } | { ok: false; message: string }> => {
    const [person] = await tx.select().from(users).where(eq(users.id, user.id)).for("update");
    if (!person || !canSubmitIdentity(person) || person.idCheckStatus === "verified") {
      return { ok: false, message: "This account cannot submit another ID check." };
    }
    // A retry of the same submission keeps its original retention deadline.
    if (person.idCheckStatus === "submitted" && person.idDocKey === docKey && person.idSelfieKey === selfieKey) {
      return { ok: true };
    }

    const [queuedForDeletion] = await tx.select({ id: deletionCleanup.id }).from(deletionCleanup)
      .where(and(eq(deletionCleanup.bucket, "id"), isNull(deletionCleanup.doneAt),
        or(eq(deletionCleanup.ref, docKey), eq(deletionCleanup.ref, selfieKey)))).limit(1);
    if (queuedForDeletion) return { ok: false, message: "Upload two new photos to replace your submission." };

    const sizes = await Promise.all([idPhotoSize(docKey), idPhotoSize(selfieKey)]);
    if (sizes.some((size) => size === null)) return { ok: false, message: "Upload both photos again." };
    const previous = [person.idDocKey, person.idSelfieKey];
    if (sizes.some((size) => size! > MAX_ID_PHOTO_BYTES)) {
      cleanup = await queueEvidenceCleanup(tx, [docKey, selfieKey].filter(key => !previous.includes(key)));
      return { ok: false, message: `Each photo must be ${MAX_ID_PHOTO_MB} MB or smaller.` };
    }
    if (previous.includes(docKey) || previous.includes(selfieKey)) {
      return { ok: false, message: "Upload two new photos to replace your submission." };
    }

    cleanup = await queueEvidenceCleanup(tx, previous);
    // The new photo may show another ID.
    await tx.delete(identityCodes).where(eq(identityCodes.userId, user.id));
    const now = new Date();
    const submittedAt = person.joinRequestedAt ?? (person.memberStatus === "pending" ? now : null);
    await tx.update(users).set({
      idCheckStatus: "submitted", idDocKey: docKey, idSelfieKey: selfieKey,
      onboardingReturnPath: onboardingReturnPath(next) ?? person.onboardingReturnPath,
      ...(submittedAt ? { joinRequestedAt: submittedAt } : {}),
      idSubmittedAt: now, updatedAt: now,
    }).where(eq(users.id, user.id));
    return { ok: true };
  });
  await startEvidenceCleanup(cleanup);
  return outcome;
}

/** Mark someone checked (or not), and delete their photos either way. */
export async function reviewIdCheck(
  userId: string, decision: "verified" | "rejected", adminId: string, expectedCommunityStatus?: "member" | "pending", localPhotosOnly = false,
): Promise<boolean> {
  const queued = await getDb().transaction(async (tx) => {
    const [person] = await tx.select().from(users)
      .where(and(eq(users.id, userId), eq(users.idCheckStatus, "submitted")))
      .for("update");
    if (!person || !canSubmitIdentity(person) || (expectedCommunityStatus && person.memberStatus !== expectedCommunityStatus)) return null;
    if (localPhotosOnly && [person.idDocKey, person.idSelfieKey].some(key => !key || !isLocalIdPhotoKey(key))) return null;
    const now = new Date();
    if (!person.idSubmittedAt || person.idSubmittedAt <= olderThanPendingWindow(now)) return null;
    const newApproval = decision === "verified" && person.communityActivationRequired;
    if (decision === "verified" && person.applicationFollowupRequestedAt && !person.applicationFollowupAnsweredAt) return null;
    if (newApproval && (!person.joinRequestedAt || !person.communityEntrySource)) return null;
    const tasks = await queueEvidenceCleanup(tx, [person.idDocKey, person.idSelfieKey]);
    const activate = decision === "verified" && !person.communityActivationRequired;
    await tx.update(users).set({
      idCheckStatus: decision, idDocKey: null, idSelfieKey: null,
      idCheckedAt: now, idCheckedById: adminId, updatedAt: now,
      ...(decision === "verified" ? {
        idVerificationMethod: "manual" as const,
        ...(newApproval ? { communityApprovedAt: person.communityApprovedAt ?? now } : {}),
        ...(activate && !accountEmailNeeded(person) ? {
          onboardingCompletedAt: person.onboardingCompletedAt ?? now,
        } : {}),
        ...(person.memberStatus === "pending" ? {
          memberStatus: "member" as const, reviewedById: adminId, reviewedAt: now,
        } : {}),
      } : {}),
    }).where(eq(users.id, userId));
    return tasks;
  });
  if (!queued) return false;
  await startEvidenceCleanup(queued);
  return true;
}

/** The person passed the hosted identity check. The team decides on the account, with no photos to look at. */
export async function approveCheckedApplication(userId: string, adminId: string): Promise<boolean> {
  const { currentHostedIdentityAttempt, queueSandboxEvidence } = await import("./identity-provider");
  const queued = await getDb().transaction(async tx => {
    const [person] = await tx.select().from(users).where(and(eq(users.id, userId), eq(users.memberStatus, "pending"),
      eq(users.idCheckStatus, "verified"))).for("update");
    if (!person || !canSubmitIdentity(person) || !person.joinRequestedAt) return null;
    if (person.applicationFollowupRequestedAt && !person.applicationFollowupAnsweredAt) return null;
    if (person.communityActivationRequired && !person.communityEntrySource) return null;
    const now = new Date();
    await tx.update(users).set({
      memberStatus: "member", reviewedById: adminId, reviewedAt: now, updatedAt: now,
      ...(person.communityActivationRequired ? { communityApprovedAt: person.communityApprovedAt ?? now } : {}),
      ...(!person.communityActivationRequired && !accountEmailNeeded(person)
        ? { onboardingCompletedAt: person.onboardingCompletedAt ?? now } : {}),
    }).where(eq(users.id, userId));
    // Nothing more to check, so the provider can delete its copy of the documents.
    const attempt = await currentHostedIdentityAttempt(userId, tx);
    const task = attempt ? await queueSandboxEvidence(tx, attempt.id, now) : null;
    return task === null ? [] : [task];
  });
  if (!queued) return false;
  await startEvidenceCleanup(queued);
  return true;
}

/** Queue metadata only. The admin endpoint authenticates and logs each photo read. */
export async function pendingIdChecks() {
  const rows = await getDb().select({
    id: users.id, name: users.name, telegramHandle: users.telegramHandle, idSubmittedAt: users.idSubmittedAt,
    applicationProfile: users.applicationProfile, memberStatus: users.memberStatus,
    inviterName: sql<string | null>`(SELECT inviter.name FROM users inviter WHERE inviter.id = ${users.invitedById})`,
  }).from(users)
    .where(and(eq(users.idCheckStatus, "submitted"), gt(users.idSubmittedAt, olderThanPendingWindow(new Date())), isNotNull(users.idDocKey), isNotNull(users.idSelfieKey)))
    .orderBy(users.idSubmittedAt);
  return rows.map((row) => {
    const url = `/api/admin/id-photos/${encodeURIComponent(row.id)}`;
    return { ...row, docUrl: `${url}/doc`, selfieUrl: `${url}/selfie` };
  });
}

/** The route verifies admin access before calling this. */
export async function readPendingIdPhoto(adminId: string, userId: string, slot: "doc" | "selfie", localOnly = false) {
  return getServiceDb().transaction(async (tx) => {
    const [submission] = await tx.select({ key: slot === "doc" ? users.idDocKey : users.idSelfieKey })
      .from(users).where(and(eq(users.id, userId), eq(users.idCheckStatus, "submitted"),
        gt(users.idSubmittedAt, olderThanPendingWindow(new Date()))))
      .for("share");
    if (!submission?.key || (localOnly && !isLocalIdPhotoKey(submission.key))) return null;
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
