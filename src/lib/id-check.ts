/**
 * The ID check: SimbaCasa's own, done by an admin.
 *
 * A member uploads a photo of their ID and a selfie; an admin compares them
 * by eye and marks the person checked or not. Then both photos are deleted.
 * All we keep is the result, when, and which admin did it: we don't need the
 * document once we know who the person is, so we don't hold on to it.
 *
 * Safeguards:
 *  - The photos live in their own private bucket (R2_ID_BUCKET), never the
 *    public photo bucket, and admins see them only through links that expire
 *    in minutes.
 *  - Each upload key names the person it was issued to, and a submission is
 *    only accepted with the sender's own keys, for photos that exist and are
 *    under MAX_ID_PHOTO_BYTES.
 *  - Every time an admin opens the list of waiting ID checks, one row per
 *    person shown goes into id_check_views.
 */
import { and, eq, isNotNull } from "drizzle-orm";
import { getDb } from "@/db";
import { idCheckViews, users, type User } from "@/db/schema";
import { createViewUrl, deletePhoto, idBucket, isOwnIdCheckKey, MAX_ID_PHOTO_BYTES, objectSize } from "./photos";

export async function submitIdCheck(
  user: User, docKey: string, selfieKey: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (user.idCheckStatus === "verified") return { ok: false, message: "Your ID is already checked." };
  if (!isOwnIdCheckKey(user.id, docKey) || !isOwnIdCheckKey(user.id, selfieKey) || docKey === selfieKey) {
    return { ok: false, message: "Upload both photos again." };
  }
  const bucket = idBucket();
  const sizes = await Promise.all([objectSize(docKey, bucket), objectSize(selfieKey, bucket)]);
  if (sizes.some((size) => size === null)) return { ok: false, message: "Upload both photos again." };
  if (sizes.some((size) => size! > MAX_ID_PHOTO_BYTES)) {
    await Promise.all([deletePhoto(docKey, bucket), deletePhoto(selfieKey, bucket)]);
    return { ok: false, message: `Each photo must be under ${MAX_ID_PHOTO_BYTES / 1024 / 1024} MB.` };
  }
  // Sending new photos replaces any still waiting: the old ones go.
  await deleteIdPhotos(user);
  await getDb().update(users).set({
    idCheckStatus: "submitted", idDocKey: docKey, idSelfieKey: selfieKey,
    idSubmittedAt: new Date(), updatedAt: new Date(),
  }).where(eq(users.id, user.id));
  return { ok: true };
}

/** Mark someone checked (or not), and delete their photos either way. */
export async function reviewIdCheck(
  userId: string, decision: "verified" | "rejected", adminId: string,
): Promise<boolean> {
  const db = getDb();
  const [person] = await db.select().from(users)
    .where(and(eq(users.id, userId), eq(users.idCheckStatus, "submitted"))).limit(1);
  if (!person) return false;
  await deleteIdPhotos(person);
  await db.update(users).set({
    idCheckStatus: decision, idDocKey: null, idSelfieKey: null,
    idCheckedAt: new Date(), idCheckedById: adminId, updatedAt: new Date(),
  }).where(eq(users.id, userId));
  return true;
}

async function deleteIdPhotos(person: Pick<User, "idDocKey" | "idSelfieKey">) {
  const bucket = idBucket();
  for (const key of [person.idDocKey, person.idSelfieKey]) {
    if (key) await deletePhoto(key, bucket);
  }
}

/**
 * Waiting ID checks, oldest first, with links that work for a few minutes.
 * Opening them is logged: one id_check_views row per person shown.
 */
export async function pendingIdChecks(adminId: string) {
  const db = getDb();
  const rows = await db
    .select({
      id: users.id, name: users.name, image: users.image, telegramHandle: users.telegramHandle,
      idDocKey: users.idDocKey, idSelfieKey: users.idSelfieKey, idSubmittedAt: users.idSubmittedAt,
    })
    .from(users)
    .where(and(eq(users.idCheckStatus, "submitted"), isNotNull(users.idDocKey)))
    .orderBy(users.idSubmittedAt);
  if (rows.length > 0) {
    await db.insert(idCheckViews).values(rows.map((r) => ({ adminId, subjectId: r.id })));
  }
  const bucket = idBucket();
  return Promise.all(rows.map(async (r) => ({
    ...r,
    docUrl: await createViewUrl(r.idDocKey!, bucket),
    selfieUrl: await createViewUrl(r.idSelfieKey!, bucket),
  })));
}
