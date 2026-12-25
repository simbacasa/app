/**
 * Contact reveals.
 *
 * Handles are hidden behind a click and every reveal is logged. That gives a
 * rate limit against bulk scraping and a signal when someone is behaving badly,
 * without pretending the data is secret from a determined person.
 *
 * Members reach each other on Telegram, by @username.
 */
import { approvedPostOwner, liveOfferFilter, liveSearchFilter } from "./post-discovery";
import { and, eq, gte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { normaliseTelegramUsername, refreshTelegramUsername } from "./telegram-username";
import { contactReveals, users, listings, housingRequests } from "@/db/schema";


/** A generous ceiling: normal use is a handful a day, scraping is hundreds. */
export const REVEALS_PER_DAY = 40;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface ContactChannel {
  method: "telegram";
  handle: string;
  /** Deep link that opens the chat app directly. */
  url: string;
}

export interface RevealedContact {
  channels: ContactChannel[];
  hostName: string | null;
}

export type RevealOutcome =
  | { ok: true; contact: RevealedContact }
  | { ok: false; reason: "rate_limited" | "no_contact" | "not_found" | "unavailable"; message: string };

type ContactTarget = { kind: "listing" | "search"; id: number } | { kind: "profile"; id: string };

export function revealContact(listingId: number, viewerId: string, kind: "listing" | "search" = "listing") {
  return revealMemberContact({ kind, id: listingId }, viewerId);
}

export async function revealMemberContact(target: ContactTarget, viewerId: string): Promise<RevealOutcome> {
  return getDb().transaction(async db => {
    await db.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`contact:${viewerId}`}, 0))`);
    const since = Date.now() - DAY_MS;
    const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(contactReveals)
      .where(and(eq(contactReveals.viewerId, viewerId), gte(contactReveals.revealedAt, since)));
    if (count >= REVEALS_PER_DAY) {
      return { ok: false, reason: "rate_limited", message: "You've looked up a lot of contacts today. Try again tomorrow." };
    }

    const member = { id: users.id, telegramId: users.telegramId, telegramHandle: users.telegramHandle, name: users.name };
    const [recipient] = target.kind === "profile"
      ? await db.select(member).from(users).where(and(eq(users.id, target.id), approvedPostOwner())).limit(1)
      : target.kind === "search"
        ? await db.select(member).from(housingRequests).innerJoin(users, eq(housingRequests.seekerId, users.id))
          .where(and(eq(housingRequests.id, target.id), liveSearchFilter(undefined, approvedPostOwner()))).limit(1)
        : await db.select(member).from(listings).innerJoin(users, eq(listings.hostId, users.id))
          .where(and(eq(listings.id, target.id), liveOfferFilter(undefined, approvedPostOwner()))).limit(1);

    if (!recipient || recipient.id === viewerId) {
      return { ok: false, reason: "not_found", message: "This contact isn’t available." };
    }

    const verified = await refreshTelegramUsername(recipient, db);
    if (verified.status === "unavailable") {
      return { ok: false, reason: "unavailable", message: "We couldn't check this member's Telegram contact right now. Try again shortly." };
    }
    const channels = contactChannels({ telegramHandle: verified.status === "verified" ? verified.handle : null });
    if (!channels.length) {
      return { ok: false, reason: "no_contact", message: "This member hasn’t added a Telegram username yet." };
    }

    await db.insert(contactReveals).values({
      viewerId, revealedAt: Date.now(),
      ...(target.kind === "profile" ? { memberId: target.id }
        : target.kind === "search" ? { requestId: target.id } : { listingId: target.id }),
    });
    return { ok: true, contact: { channels, hostName: recipient.name } };
  });
}

export function contactAvailableSql() {
  return sql<boolean>`nullif(btrim(ltrim(btrim(${users.telegramHandle}), '@')), '') is not null`;
}

/** How this person can be reached: their Telegram, if they have a username. */
export function contactChannels(u: { telegramHandle: string | null }): ContactChannel[] {
  const handle = normaliseTelegramUsername(u.telegramHandle);
  return handle ? [{ method: "telegram", handle, url: telegramUrl(handle) }] : [];
}

export function telegramUrl(handle: string): string {
  return `https://t.me/${encodeURIComponent(handle.replace(/^@/, "").trim())}`;
}

/**
 * Does this person have a direct Telegram contact link?
 *
 * This is a display hint. The publication and contact endpoints verify the current username with Telegram.
 */
export function hasContact(u: { telegramHandle: string | null }): boolean {
  return Boolean(normaliseTelegramUsername(u.telegramHandle));
}
