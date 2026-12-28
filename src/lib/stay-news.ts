import { getSql } from "@/db";
import { billingEmailAccepted } from "./billing-email";
import { formatDay, formatRange, todayInBerlin } from "./dates";
import { newsEmailKey, sendNewsEmail } from "./member-news";
import { directMessagePayload, sendDirect, type DirectCopy } from "./telegram-direct";
import type { EmailScenario } from "./transactional-email/render";

type Period = { starts_on: number | null; ends_on: number | null };
export type StayNews = {
  kind: "recorded" | "cancelled" | "changed" | "denied";
  /** The person reading this shares the home. */
  toHost: boolean;
  /** First name of the person who did it. */
  by: string | null; title: string; periods: Period[]; arrangement: string;
};

function dates(periods: Period[]) {
  return periods.map(({ starts_on: start, ends_on: end }) => start !== null && end !== null ? formatRange(start, end)
    : start !== null ? `from ${formatDay(start)}` : "").filter(Boolean).join(" · ");
}

export function stayNewsCopy({ kind, toHost, by, title, periods, arrangement }: StayNews): DirectCopy & { scenario: EmailScenario } {
  const name = by?.trim().split(/\s+/)[0] || (toHost ? "Your guest" : "Your host");
  const stay = [`“${title}”`, dates(periods)].filter(Boolean).join(", ");
  const link = { button: "See the stay", path: `/experiences/${arrangement}` };
  switch (kind) {
    case "recorded": return { scenario: "stay-recorded", heading: "A home found. ☀️",
      body: `${name} recorded your stay: ${stay}.\n\n${periods.every(({ ends_on: end }) => end !== null && end <= todayInBerlin()) ? "" : "Make yourself at home. "}If this isn’t right, please tell us.`,
      ...link, second: { button: "This isn’t right", path: `${link.path}?wrong=1` } };
    case "cancelled": return { scenario: "stay-cancelled", heading: "A stay was cancelled.",
      body: `${name} cancelled the stay: ${stay}.${toHost ? "\n\nYou can put these dates back online." : ""}`, ...link };
    case "changed": return { scenario: "stay-changed", heading: "A stay has new dates.",
      body: `${name} changed the dates. The stay is now: ${stay}.`, ...link };
    case "denied": return { scenario: "stay-denied", heading: "Did this stay happen?",
      body: `${name} told us this one didn’t take place: ${stay}.\n\n${toHost
        ? "If that’s right, you can put free dates back online. If it did take place, you can still write your review."
        : "If it did take place, you can still write your review."}`, ...link };
  }
}

/** By Telegram, or by email when that didn't arrive. Safe to repeat with the same key. */
async function send(userId: string, noticeKey: string, news: StayNews) {
  // Telegram was too busy last time and the email took over.
  if (await billingEmailAccepted(newsEmailKey(userId, noticeKey))) return;
  const { scenario, ...copy } = stayNewsCopy(news);
  const outcome = await sendDirect(userId, noticeKey, chatId => directMessagePayload(chatId, copy),
    { sticker: news.kind === "recorded" ? process.env.TELEGRAM_CONNECTION_STICKER_ID : undefined });
  if (outcome === "unreachable" || outcome === "retry") await sendNewsEmail(userId, noticeKey, scenario, copy.body, copy.path);
}

type Stay = Period & {
  id: number; arrangement_id: string | null; host_id: string; guest_id: string | null; listing_title: string;
  cancelled_by: "host" | "guest" | null; host: string | null; guest: string | null;
};

/** The periods this news is about, in order. */
async function load(stayId: number, together: "recorded" | "cancelled" | "this one") {
  const db = getSql();
  return db<Stay[]>`
    SELECT s.id,s.arrangement_id,s.host_id,s.guest_id,s.listing_title,s.starts_on,s.ends_on,s.cancelled_by,h.name AS host,g.name AS guest
    FROM stays s JOIN stays one ON one.id=${stayId} AND ${together === "this one" ? db`s.id=one.id`
      : together === "cancelled" ? db`s.arrangement_id=one.arrangement_id AND s.cancelled_at=one.cancelled_at`
      : db`(s.id=one.id OR s.arrangement_id=one.arrangement_id) AND s.cancelled_at IS NULL`}
    JOIN users h ON h.id=s.host_id JOIN users g ON g.id=s.guest_id
    ORDER BY s.starts_on NULLS LAST,s.id`;
}

async function quietly(run: () => Promise<unknown>) {
  try { await run(); } catch (error) {
    console.warn("Could not send news about a stay:", error instanceof Error ? error.message : error);
  }
}

/** Tell the guest which home and dates the host recorded. */
export const tellGuestAboutStay = (stayId: number) => quietly(async () => {
  const periods = await load(stayId, "recorded");
  const [stay] = periods;
  if (!stay?.guest_id || !stay.arrangement_id) return;
  await send(stay.guest_id, `stay-guest:${stayId}`, { kind: "recorded", toHost: false, by: stay.host,
    title: stay.listing_title, periods, arrangement: stay.arrangement_id });
});

const tellTheOther = (stay: Stay, byHost: boolean, key: string, kind: StayNews["kind"], periods: Period[]) =>
  send(byHost ? stay.guest_id! : stay.host_id, key, { kind, toHost: !byHost, by: byHost ? stay.host : stay.guest,
    title: stay.listing_title, periods, arrangement: stay.arrangement_id! });

/** Tell the other person, once for everything that was cancelled together. */
export const onStayCancelled = (stayId: number) => quietly(async () => {
  const periods = await load(stayId, "cancelled");
  if (!periods.length || !periods[0].cancelled_by) return;
  await tellTheOther(periods[0], periods[0].cancelled_by === "host", `stay-cancelled:${Math.min(...periods.map(period => period.id))}`, "cancelled", periods);
});

export const onStayDatesChanged = (stayId: number, by: string) => quietly(async () => {
  const [stay] = await load(stayId, "this one");
  if (stay) await tellTheOther(stay, stay.host_id === by, `stay-dates:${stayId}:${stay.starts_on}-${stay.ends_on}`, "changed", [stay]);
});

export const onStayDenied = (stayId: number, by: string) => quietly(async () => {
  const periods = await load(stayId, "recorded");
  const [stay] = periods;
  if (stay) await tellTheOther(stay, stay.host_id === by, `stay-denied:${stayId}`, "denied", periods);
});

/** Daily (cron): news from the last week that neither Telegram nor the email provider accepted. */
export async function retryStayNews(now = new Date()) {
  const since = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  const rows = await getSql()<{ recorded: number | null; cancelled: number | null }[]>`
    SELECT min(id) FILTER (WHERE cancelled_at IS NULL AND created_at>${since}) AS recorded,
      min(id) FILTER (WHERE cancelled_at>${since}) AS cancelled
    FROM stays WHERE arrangement_id IS NOT NULL AND guest_id IS NOT NULL AND (created_at>${since} OR cancelled_at>${since})
    GROUP BY arrangement_id,cancelled_at`;
  for (const { recorded, cancelled } of rows) {
    if (recorded) await tellGuestAboutStay(recorded);
    if (cancelled) await onStayCancelled(cancelled);
  }
}
