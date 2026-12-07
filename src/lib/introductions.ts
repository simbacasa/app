/**
 * Bot-mediated introductions — PROTOTYPE (P0-H), behind INTRODUCTIONS_ENABLED.
 *
 * Flow (Boris, 7 Dec 2026: no public username required):
 *  1. An approved member asks for an introduction on someone's post, and
 *     chooses how they may be reached (their @username if they have one, or
 *     a temporary Telegram contact link they paste).
 *  2. The bot (SimbaCasa Kitten) sends the post's owner a request with
 *     buttons: accept, decline, block this person, stop all requests.
 *  3. Nothing is shared until the owner accepts and chooses what to share.
 *  4. Then each side receives exactly what the other chose — never a phone
 *     number, never an address.
 *  5. Members can block a person or pause all requests at any time.
 *
 * Only for a dedicated test bot, test group and test accounts until approved.
 * Limits are the DEC-3 proposal, not an approved decision.
 */
import { and, count, eq, gt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { introductions, listings, memberBlocks, users, type IntroShare } from "@/db/schema";
import { botCall, isBotConfigured, isBlockedByUser } from "./telegram-api";
import { escapeHtml } from "./bot";
import { isMember } from "./session";

/** DEC-3 proposal (not yet approved): pilot defaults, one place to change. */
export const INTRO_LIMITS = { perDay: 5, perWeek: 20, cooldownDaysAfterDecline: 30, expiresAfterDays: 7 } as const;

const DAY_MS = 86_400_000;

export type IntroAction = "accept_username" | "decline" | "block" | "pause";
const ACTION_CODES: Record<IntroAction, string> = { accept_username: "a", decline: "d", block: "b", pause: "p" };

/** callback_data for an inline button: short, and checked against the sender on use. */
export function callbackData(introId: number, action: IntroAction): string {
  return `intro:${introId}:${ACTION_CODES[action]}`;
}

export function parseCallbackData(data: string): { introId: number; action: IntroAction } | null {
  const m = /^intro:(\d{1,10}):([adbp])$/.exec(data);
  if (!m) return null;
  const action = (Object.entries(ACTION_CODES).find(([, c]) => c === m[2])![0]) as IntroAction;
  return { introId: Number(m[1]), action };
}

/**
 * A temporary Telegram contact link, which members without a username can
 * create in their app. Nothing else is accepted: no phone numbers, no other sites.
 */
export function parseShareLink(raw: string): string | null {
  const url = raw.trim();
  if (/^https:\/\/t\.me\/contact\/[A-Za-z0-9_-]{8,64}$/.test(url)) return url;
  if (/^tg:\/\/contact\?token=[A-Za-z0-9_-]{8,64}$/.test(url)) return url;
  return null;
}

export function shareFromInput(
  input: { kind?: string; url?: string }, person: { telegramHandle: string | null },
): IntroShare | { error: string } {
  if (input.kind === "username") {
    return person.telegramHandle ? { kind: "username" } : { error: "You don't have a Telegram username. Paste a temporary contact link instead." };
  }
  if (input.kind === "link") {
    const url = parseShareLink(input.url ?? "");
    return url ? { kind: "link", url } : { error: "Paste a temporary contact link from Telegram (t.me/contact/…)." };
  }
  return { error: "Choose how you can be reached." };
}

/** What one side sees about the other, once accepted. */
export function describeShare(share: IntroShare, person: { telegramHandle: string | null; name: string | null }): string {
  const name = escapeHtml(person.name ?? "A member");
  if (share.kind === "username" && person.telegramHandle) {
    const handle = person.telegramHandle.replace(/^@/, "");
    return `${name}: @${escapeHtml(handle)} (https://t.me/${encodeURIComponent(handle)})`;
  }
  if (share.kind === "link") return `${name}: ${escapeHtml(share.url)}`;
  return `${name} will write to you.`;
}

export type RequestOutcome =
  | { ok: true; id: number; delivered: boolean }
  | { ok: false; status: number; message: string };

/** Step 1–2: an approved member asks for an introduction on an offer. */
export async function requestIntroduction(
  requesterId: string, listingId: number, share: IntroShare, now = new Date(),
): Promise<RequestOutcome> {
  const db = getDb();
  const [requester] = await db.select().from(users).where(eq(users.id, requesterId)).limit(1);
  if (!requester || !isMember(requester) || requester.isBanned) {
    return { ok: false, status: 403, message: "Only approved members can ask for introductions." };
  }
  const [post] = await db.select({ id: listings.id, title: listings.title, status: listings.status, hostId: listings.hostId })
    .from(listings).where(eq(listings.id, listingId)).limit(1);
  if (!post || post.status !== "published") return { ok: false, status: 404, message: "That place isn't available." };
  if (post.hostId === requesterId) return { ok: false, status: 400, message: "That's your own place." };

  const [recipient] = await db.select().from(users).where(eq(users.id, post.hostId)).limit(1);
  const [blocked] = await db.select({ n: count() }).from(memberBlocks).where(and(
    eq(memberBlocks.blockerId, post.hostId), eq(memberBlocks.blockedId, requesterId)));
  // A block or a pause looks the same to the requester as "not available".
  if (!recipient || recipient.introRequestsPaused || Number(blocked?.n) > 0 || recipient.isBanned) {
    return { ok: false, status: 409, message: "This member isn't taking introduction requests right now." };
  }

  const since = (days: number) => new Date(now.getTime() - days * DAY_MS);
  const [day] = await db.select({ n: count() }).from(introductions).where(and(
    eq(introductions.requesterId, requesterId), gt(introductions.createdAt, since(1))));
  const [week] = await db.select({ n: count() }).from(introductions).where(and(
    eq(introductions.requesterId, requesterId), gt(introductions.createdAt, since(7))));
  if (Number(day?.n) >= INTRO_LIMITS.perDay || Number(week?.n) >= INTRO_LIMITS.perWeek) {
    return { ok: false, status: 429, message: "You've asked for a lot of introductions. Try again later." };
  }
  const [declined] = await db.select({ n: count() }).from(introductions).where(and(
    eq(introductions.requesterId, requesterId), eq(introductions.recipientId, post.hostId),
    eq(introductions.status, "declined"), gt(introductions.respondedAt, since(INTRO_LIMITS.cooldownDaysAfterDecline))));
  if (Number(declined?.n) > 0) {
    return { ok: false, status: 409, message: "This member isn't taking introduction requests right now." };
  }

  const inserted = await db.insert(introductions).values({
    requesterId, recipientId: post.hostId, postKind: "offer", postId: post.id, requesterShare: share,
    expiresAt: new Date(now.getTime() + INTRO_LIMITS.expiresAfterDays * DAY_MS),
  }).onConflictDoNothing().returning({ id: introductions.id });
  if (inserted.length === 0) return { ok: false, status: 409, message: "You've already asked. Waiting for an answer." };
  const id = inserted[0].id;

  const delivered = await dmPerson(recipient, [
    `<b>Introduction request</b>`,
    `${escapeHtml(requester.name ?? "A member")} is interested in your place <b>${escapeHtml(post.title)}</b>.`,
    `Profile: ${siteUrl(`/members/${requester.id}`)}`,
    "",
    "Nothing about you is shared unless you accept.",
  ].join("\n"), {
    inline_keyboard: [
      ...(recipient.telegramHandle ? [[{ text: "Accept and share my @username", callback_data: callbackData(id, "accept_username") }]] : []),
      [{ text: "Accept and choose what to share", url: siteUrl(`/introductions`) }],
      [{ text: "Decline", callback_data: callbackData(id, "decline") }],
      [{ text: "Block this person", callback_data: callbackData(id, "block") },
        { text: "Stop all requests", callback_data: callbackData(id, "pause") }],
    ],
  });
  return { ok: true, id, delivered };
}

export type RespondOutcome = { ok: true; status: string } | { ok: false; status: number; message: string };

/** Steps 3–5: the recipient answers, from the bot or the website. */
export async function respondToIntroduction(
  introId: number, recipientId: string, action: IntroAction | "accept", share?: IntroShare, now = new Date(),
): Promise<RespondOutcome> {
  const db = getDb();
  // Messages are sent after the transaction commits, never while it holds locks.
  const outbox: (() => Promise<unknown>)[] = [];
  const outcome = await db.transaction(async (tx): Promise<RespondOutcome> => {
    await tx.execute(sql`SELECT id FROM introductions WHERE id = ${introId} FOR UPDATE`);
    const [intro] = await tx.select().from(introductions).where(eq(introductions.id, introId)).limit(1);
    if (!intro || intro.recipientId !== recipientId) return { ok: false, status: 404, message: "Not found." } as const;
    if (action === "pause") {
      await tx.update(users).set({ introRequestsPaused: true }).where(eq(users.id, recipientId));
    }
    if (action === "block" || action === "pause" || action === "decline") {
      if (action === "block") {
        await tx.insert(memberBlocks).values({ blockerId: recipientId, blockedId: intro.requesterId }).onConflictDoNothing();
      }
      if (intro.status === "pending") {
        await tx.update(introductions).set({ status: "declined", respondedAt: now }).where(eq(introductions.id, introId));
        outbox.push(() => notifyRequester(intro.requesterId, "The member you asked isn't available right now. Nothing was shared."));
      }
      return { ok: true, status: action === "decline" ? "declined" : action === "block" ? "blocked" : "paused" } as const;
    }

    // Accepting.
    if (intro.status !== "pending") return { ok: true, status: intro.status } as const; // double tap: no-op
    if (intro.expiresAt <= now) return { ok: false, status: 410, message: "This request has expired." } as const;
    const [recipient] = await tx.select().from(users).where(eq(users.id, recipientId)).limit(1);
    const [requester] = await tx.select().from(users).where(eq(users.id, intro.requesterId)).limit(1);
    const chosen: IntroShare | undefined = action === "accept_username" ? { kind: "username" } : share;
    if (!chosen || (chosen.kind === "username" && !recipient.telegramHandle)) {
      return { ok: false, status: 400, message: "Choose what to share." } as const;
    }
    await tx.update(introductions).set({ status: "accepted", recipientShare: chosen, respondedAt: now })
      .where(eq(introductions.id, introId));
    const [post] = await tx.select({ title: listings.title }).from(listings).where(eq(listings.id, intro.postId)).limit(1);
    const about = post ? ` about <b>${escapeHtml(post.title)}</b>` : "";
    outbox.push(() => dmPerson(requester, [`Good news: your introduction${about} was accepted.`, "",
      describeShare(chosen, recipient), "", siteUrl(`/listing/${intro.postId}`)].join("\n")));
    outbox.push(() => dmPerson(recipient, ["You accepted. Here is how to reach them:", "",
      describeShare(intro.requesterShare, requester)].join("\n")));
    return { ok: true, status: "accepted" } as const;
  });
  for (const send of outbox) await send();
  return outcome;
}

/** From the webhook: a button in an introduction request was pressed. */
export async function handleIntroCallback(
  query: { id: string; from: { id: number }; data?: string },
): Promise<void> {
  const parsed = query.data ? parseCallbackData(query.data) : null;
  let answer = "Sorry, that didn't work.";
  if (parsed) {
    // Only the recipient's own Telegram account can answer.
    const [person] = await getDb().select({ id: users.id }).from(users)
      .where(eq(users.telegramId, query.from.id)).limit(1);
    if (person) {
      const outcome = await respondToIntroduction(parsed.introId, person.id, parsed.action);
      answer = outcome.ok ? ({
        accepted: "Accepted. We've sent both of you the details.", declined: "Declined. Nothing was shared.",
        blocked: "Blocked. They can't send you requests.", paused: "You won't get introduction requests any more.",
      } as Record<string, string>)[outcome.status] ?? "Done." : outcome.message;
    }
  }
  await botCall("answerCallbackQuery", { callback_query_id: query.id, text: answer }).catch(() => {});
}

/** The website's list: requests waiting for me, and the ones I sent. */
export async function introductionsFor(userId: string) {
  const db = getDb();
  const rows = await db.select({
    intro: introductions,
    title: listings.title,
    requesterName: users.name,
  }).from(introductions)
    .leftJoin(listings, eq(listings.id, introductions.postId))
    .innerJoin(users, eq(users.id, introductions.requesterId))
    .where(sql`${introductions.recipientId} = ${userId} OR ${introductions.requesterId} = ${userId}`)
    .orderBy(sql`${introductions.createdAt} DESC`).limit(50);
  return rows.map((r) => ({
    id: r.intro.id, title: r.title, status: effectiveIntroStatus(r.intro),
    incoming: r.intro.recipientId === userId, requesterName: r.requesterName,
  }));
}

export function effectiveIntroStatus(i: { status: string; expiresAt: Date }, now = new Date()): string {
  return i.status === "pending" && i.expiresAt <= now ? "expired" : i.status;
}

/* ------------------------------------------------------------ messaging */

function siteUrl(path = ""): string {
  return (process.env.BETTER_AUTH_URL ?? "http://localhost:4000").replace(/\/$/, "") + path;
}

/**
 * DM someone; record whether the bot can reach them. Returns whether it was
 * delivered. A person the bot can't reach still sees requests on the site.
 */
async function dmPerson(
  person: { id: string; telegramId: number | null }, html: string, replyMarkup?: unknown,
): Promise<boolean> {
  if (!isBotConfigured() || !person.telegramId) return false;
  try {
    await botCall("sendMessage", {
      chat_id: person.telegramId, text: html, parse_mode: "HTML",
      link_preview_options: { is_disabled: true }, ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    });
    await getDb().update(users).set({ botDmStatus: "ok" }).where(eq(users.id, person.id));
    return true;
  } catch (error) {
    if (isBlockedByUser(error)) {
      await getDb().update(users).set({ botDmStatus: "blocked" }).where(eq(users.id, person.id));
    } else {
      console.warn("Introductions: couldn't send a message:", error instanceof Error ? error.message : error);
    }
    return false;
  }
}

async function notifyRequester(userId: string, text: string) {
  const [person] = await getDb().select({ id: users.id, telegramId: users.telegramId }).from(users)
    .where(eq(users.id, userId)).limit(1);
  if (person) await dmPerson(person, text);
}
