import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, gt, inArray, lt } from "drizzle-orm";
import { getDb } from "@/db";
import { sharedPostInvitationRequests as requests, users } from "@/db/schema";
import { accountEmailDeliveryAvailable, sendAccountEmail } from "./billing-email";
import { inviteUrl, personalInvitationEligibility, personalInviteCode } from "./invites";
import { activeSharedPostOwner, loadSharedPost, memberPostPath, type SharedPostKind } from "./shared-posts";
import { sendMemberNews } from "./member-news";
import { allowSupportSubmission } from "./support-rate";

const digest = (token: string) => createHash("sha256").update(token).digest("hex");
const inboxLifetime = 30 * 86_400_000;
const verificationLifetime = 86_400_000;

type RequestPost = { offerId: number | null; searchId: number | null };
function postOf(row: RequestPost): [SharedPostKind, number] {
  return row.offerId !== null ? ["offer", row.offerId] : ["search", row.searchId!];
}

async function canReceiveInvitations(ownerId: string) {
  const [user] = await getDb().select({ id: users.id }).from(users).where(personalInvitationEligibility(ownerId)).limit(1);
  return Boolean(user);
}

export async function beginSharedInvitation(request: Request, origin: string, input: {
  kind: SharedPostKind; postId: number; firstName: string; email: string; note: string;
}) {
  const { kind, postId, firstName, note } = input;
  const email = input.email.trim().toLowerCase();
  if (!await allowSupportSubmission(request, email, "invitation-request")) return "limited";
  const ownerId = await activeSharedPostOwner(kind, postId);
  if (!ownerId || !await canReceiveInvitations(ownerId)) return "unavailable";
  if (!accountEmailDeliveryAvailable(email)) return "unavailable";

  const db = getDb();
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const postColumn = kind === "offer" ? requests.offerId : requests.searchId;
  // Expired requests can be restarted. An unexpired request can trigger only one verification email.
  await db.delete(requests).where(and(eq(postColumn, postId), eq(requests.email, email), lt(requests.expiresAt, now)));
  const [created] = await db.insert(requests).values({
    id: randomUUID(), ownerId, [kind === "offer" ? "offerId" : "searchId"]: postId,
    firstName, email, note, tokenDigest: digest(token), expiresAt: new Date(+now + verificationLifetime),
  }).onConflictDoNothing().returning({ id: requests.id });
  if (!created) return "check-email";
  const url = new URL("/share/verify", origin);
  url.searchParams.set("token", token);
  const sent = await sendAccountEmail(`shared-invite-verify:${created.id}`, email, "Confirm your invitation request",
    `Confirm your email address to send your invitation request to the member who created the post.\n\n${url}\n\nThis link expires in 24 hours. If you did not ask for an invitation, you can ignore this email.`,
    { scenario: "shared-invitation-verify", locale: "en", actionUrl: url.href });
  if (sent) return "check-email";
  // Without the email nobody can confirm this request, so don't let it block another try.
  await db.delete(requests).where(and(eq(requests.id, created.id), eq(requests.status, "unverified")));
  return "unavailable";
}

/** Returns the id of the request that was just confirmed. */
export async function verifySharedInvitation(token: string) {
  if (!/^[\w-]{43}$/.test(token)) return null;
  const db = getDb();
  const now = new Date();
  const [row] = await db.select().from(requests).where(and(eq(requests.tokenDigest, digest(token)), gt(requests.expiresAt, now))).limit(1);
  if (!row || row.status !== "unverified") return null;
  if (await activeSharedPostOwner(...postOf(row)) !== row.ownerId || !await canReceiveInvitations(row.ownerId)) return null;
  const [saved] = await db.update(requests).set({ status: "pending", expiresAt: new Date(+now + inboxLifetime) })
    .where(and(eq(requests.id, row.id), eq(requests.status, "unverified"), gt(requests.expiresAt, now)))
    .returning({ id: requests.id });
  return saved?.id ?? null;
}

/** Tell the member that a visitor confirmed their request. */
export async function announceSharedInvitation(id: string) {
  const [row] = await getDb().select({ ownerId: requests.ownerId }).from(requests)
    .where(and(eq(requests.id, id), eq(requests.status, "pending"), gt(requests.expiresAt, new Date())));
  if (row) await sendMemberNews(row.ownerId, `shared-invitation:${id}`, "invitationRequest");
}

/** Daily (cron): announcements from the last week that couldn't be delivered at the time. */
export async function retrySharedInvitationNews(now = new Date()) {
  const rows = await getDb().select({ id: requests.id }).from(requests).where(and(eq(requests.status, "pending"),
    gt(requests.expiresAt, new Date(+now + inboxLifetime - 7 * 86_400_000))));
  for (const { id } of rows) await announceSharedInvitation(id);
}

export async function sharedInvitationInbox(ownerId: string) {
  const rows = await getDb().select({
    id: requests.id, firstName: requests.firstName, email: requests.email, note: requests.note,
    offerId: requests.offerId, searchId: requests.searchId, status: requests.status,
  }).from(requests).where(and(eq(requests.ownerId, ownerId), inArray(requests.status, ["pending", "sending"]),
    gt(requests.expiresAt, new Date()))).orderBy(desc(requests.createdAt)).limit(30);
  return Promise.all(rows.map(async ({ offerId, searchId, ...row }) => {
    const [kind, postId] = postOf({ offerId, searchId });
    const post = await loadSharedPost(kind, postId);
    return { ...row, title: post?.title ?? (kind === "offer" ? "Unavailable home offer" : "Unavailable home search"), href: post ? memberPostPath(kind, postId) : null };
  }));
}

export async function answerSharedInvitation(ownerId: string, id: string, action: "send" | "decline") {
  const db = getDb();
  const active = and(eq(requests.id, id), eq(requests.ownerId, ownerId), gt(requests.expiresAt, new Date()));
  if (action === "decline") {
    const [row] = await db.update(requests).set({ status: "declined", note: "" })
      .where(and(active, eq(requests.status, "pending"))).returning({ id: requests.id });
    return Boolean(row);
  }
  const [row] = await db.select().from(requests).where(and(active, inArray(requests.status, ["pending", "sending"]))).limit(1);
  if (!row || !accountEmailDeliveryAvailable(row.email) || await activeSharedPostOwner(...postOf(row)) !== ownerId) return false;
  const code = await personalInviteCode(ownerId);
  if (!code) return false;
  const [claimed] = await db.update(requests).set({ status: "sending" })
    .where(and(active, inArray(requests.status, ["pending", "sending"]))).returning({ id: requests.id });
  if (!claimed) return false;
  const actionUrl = inviteUrl(code);
  const sent = await sendAccountEmail(`shared-invite-send:${id}`, row.email, "You’re invited to SimbaCasa",
    `A SimbaCasa member accepted your invitation request. Use their invitation link to apply to join:\n\n${actionUrl}`,
    { scenario: "shared-invitation", locale: "en", actionUrl });
  if (sent) await db.update(requests).set({ status: "sent", note: "" }).where(and(active, eq(requests.status, "sending")));
  return sent;
}

export async function pruneSharedInvitationRequests() {
  await getDb().delete(requests).where(lt(requests.expiresAt, new Date()));
}
