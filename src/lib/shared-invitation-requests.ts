import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, gt, inArray, isNull, lt, or } from "drizzle-orm";
import { getDb } from "@/db";
import { sharedPostInvitationRequests as requests, users, type User } from "@/db/schema";
import { accountEmailDeliveryAvailable, sendAccountEmail } from "./billing-email";
import { inviteUrl, personalInvitationEligibility, personalInviteCode } from "./invites";
import { activeSharedPostOwner, loadSharedPost, memberPostPath, type SharedPostKind } from "./shared-posts";
import { sendNewsEmail } from "./member-news";
import { needsApplicationInvitation } from "./onboarding-progress";
import { allowSupportSubmission } from "./support-rate";
import { directMessagePayload, sendDirect } from "./telegram-direct";
import { normaliseTelegramUsername } from "./telegram-username";
import { emailCatalogue } from "./transactional-email/render";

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

/** Ask with the Telegram account they are signed in with. There is no address to confirm, so it reaches the member at once. */
export async function askWithTelegram(request: Request, user: User, input: { kind: SharedPostKind; postId: number; note: string }) {
  const { kind, postId, note } = input;
  if (!user.telegramId || !needsApplicationInvitation(user)) return { status: "not-needed" } as const;
  if (!await allowSupportSubmission(request, user.id, "invitation-request")) return { status: "limited" } as const;
  const ownerId = await activeSharedPostOwner(kind, postId);
  if (!ownerId || !await canReceiveInvitations(ownerId)) return { status: "unavailable" } as const;

  const db = getDb();
  const now = new Date();
  const postColumn = kind === "offer" ? requests.offerId : requests.searchId;
  await db.delete(requests).where(and(eq(postColumn, postId), eq(requests.requesterId, user.id), lt(requests.expiresAt, now)));
  const [created] = await db.insert(requests).values({
    id: randomUUID(), ownerId, [kind === "offer" ? "offerId" : "searchId"]: postId, requesterId: user.id,
    firstName: user.name?.trim().split(/\s+/)[0].slice(0, 64) || "Someone", note, status: "pending", expiresAt: new Date(+now + inboxLifetime),
  }).onConflictDoNothing().returning({ id: requests.id });
  return { status: "sent", id: created?.id ?? null } as const;
}

/** Where someone's own request for this post stands. A no stays quiet, so it looks like still waiting. */
export async function ownInvitationRequest(userId: string, kind: SharedPostKind, postId: number): Promise<"invited" | "waiting" | null> {
  const [row] = await getDb().select({ status: requests.status }).from(requests)
    .where(and(eq(requests.requesterId, userId), eq(kind === "offer" ? requests.offerId : requests.searchId, postId),
      gt(requests.expiresAt, new Date()))).limit(1);
  return row ? row.status === "sent" ? "invited" : "waiting" : null;
}

/** The personal link of a member who said yes to this person, so they can carry on from anywhere on the site. */
export async function acceptedInvitationCode(userId: string) {
  const rows = await getDb().select({ ownerId: requests.ownerId }).from(requests)
    .where(and(eq(requests.requesterId, userId), eq(requests.status, "sent"), gt(requests.expiresAt, new Date())))
    .orderBy(desc(requests.createdAt)).limit(5);
  for (const { ownerId } of rows) {
    const code = await personalInviteCode(ownerId);
    if (code) return code;
  }
  return null;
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

/** Outsiders choose these words, and Telegram turns anything like an address into a link. Those stay on our own page. */
const plain = (text: string) => /[\p{L}\p{N}_]\.[\p{L}\p{N}_]|:\/\/|[@#/]/u.test(text) ? null : text;

/** Tell the member who asked, for which post and why. */
export async function announceSharedInvitation(id: string) {
  const [row] = await getDb().select().from(requests)
    .where(and(eq(requests.id, id), eq(requests.status, "pending"), gt(requests.expiresAt, new Date())));
  if (!row) return;
  const [kind, postId] = postOf(row);
  const city = (await loadSharedPost(kind, postId))?.city;
  const heading = `${plain(row.firstName) ?? "Someone"} would like to join! 👋`;
  const body = `They saw your ${kind === "offer" ? "home" : "search"}${city ? ` in ${city}` : ""} and asked you for an invitation.`;
  const note = plain(row.note);
  const path = `/invite/request/${id}`;
  const key = `shared-invitation:${id}`;
  const delivery = await sendDirect(row.ownerId, key, chatId => directMessagePayload(chatId,
    { heading, body: note ? `${body}\n\n“${note}”` : body, button: "View request", path }));
  if (delivery === "unreachable") await sendNewsEmail(row.ownerId, key, "invitation-request", emailCatalogue["invitation-request"].en.intro, path);
}

/** Tell someone who asked with Telegram that they're invited. If the bot can't write to them, they see it on the site. */
async function announceYes(id: string) {
  const [row] = await getDb().select({ requesterId: requests.requesterId, ownerId: requests.ownerId }).from(requests)
    .where(and(eq(requests.id, id), eq(requests.status, "sent")));
  const code = row?.requesterId ? await personalInviteCode(row.ownerId) : null;
  if (!code) return;
  await sendDirect(row.requesterId!, `shared-invite-yes:${id}`, chatId => directMessagePayload(chatId, {
    heading: "You're invited to SimbaCasa! 💌", body: "The member you asked has sent you an invitation. You can apply to join now.",
    button: "Apply to join", path: `/join/${code}`,
  }));
}

/** Daily (cron): messages from the last week that couldn't be delivered at the time. */
export async function retrySharedInvitationNews(now = new Date()) {
  const recent = gt(requests.expiresAt, new Date(+now + inboxLifetime - 7 * 86_400_000));
  const asked = await getDb().select({ id: requests.id }).from(requests).where(and(eq(requests.status, "pending"), recent));
  for (const { id } of asked) await announceSharedInvitation(id);
  const invited = await getDb().select({ id: requests.id }).from(requests).innerJoin(users, eq(requests.requesterId, users.id))
    .where(and(eq(requests.status, "sent"), recent, eq(users.memberStatus, "pending"), isNull(users.communityEntrySource)));
  for (const { id } of invited) await announceYes(id);
}

const requestColumns = {
  id: requests.id, firstName: requests.firstName, email: requests.email, note: requests.note, offerId: requests.offerId,
  searchId: requests.searchId, status: requests.status, handle: users.telegramHandle, image: users.image,
};

/** A request as its member sees it. */
export type InvitationRequest = {
  id: string; firstName: string; email: string | null; handle: string | null; image: string | null; note: string;
  title: string; href: string | null; status: "unverified" | "pending" | "sending" | "sent" | "declined";
};

async function forOwner({ offerId, searchId, handle, ...row }: Omit<InvitationRequest, "title" | "href"> & RequestPost): Promise<InvitationRequest> {
  const [kind, postId] = postOf({ offerId, searchId });
  const post = await loadSharedPost(kind, postId);
  return { ...row, handle: normaliseTelegramUsername(handle), title: post?.title ?? (kind === "offer" ? "Unavailable home offer" : "Unavailable home search"),
    href: post ? memberPostPath(kind, postId) : null };
}

export async function sharedInvitationInbox(ownerId: string) {
  const rows = await getDb().select(requestColumns).from(requests).leftJoin(users, eq(requests.requesterId, users.id))
    .where(and(eq(requests.ownerId, ownerId), inArray(requests.status, ["pending", "sending"]),
      gt(requests.expiresAt, new Date()))).orderBy(desc(requests.createdAt)).limit(30);
  return Promise.all(rows.map(forOwner));
}

/** One request, only for the member it was sent to. */
export async function ownedInvitationRequest(ownerId: string, id: string) {
  const [row] = await getDb().select(requestColumns).from(requests).leftJoin(users, eq(requests.requesterId, users.id))
    .where(and(eq(requests.id, id), eq(requests.ownerId, ownerId), inArray(requests.status, ["pending", "sending", "sent", "declined"]),
      gt(requests.expiresAt, new Date()))).limit(1);
  return row ? forOwner(row) : null;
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
  if (!row || row.email && !accountEmailDeliveryAvailable(row.email) || await activeSharedPostOwner(...postOf(row)) !== ownerId) return false;
  const code = await personalInviteCode(ownerId);
  if (!code) return false;
  if (!row.email) {
    // Their account carries the yes, so it counts even when the bot can't write to them. They get the full time to use it.
    const [invited] = await db.update(requests).set({ status: "sent", note: "", expiresAt: new Date(Date.now() + inboxLifetime) })
      .where(and(active, eq(requests.status, "pending"))).returning({ id: requests.id });
    if (invited) await announceYes(id);
    return Boolean(invited);
  }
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

/** An account made only to ask goes with its request (data-retention.ts), so those rows wait a little for that. */
export async function pruneSharedInvitationRequests(now = new Date()) {
  await getDb().delete(requests).where(or(and(isNull(requests.requesterId), lt(requests.expiresAt, now)),
    lt(requests.expiresAt, new Date(+now - 7 * 86_400_000))));
}
