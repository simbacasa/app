import { getSql } from "@/db";
import { billingEmailAccepted } from "./billing-email";
import { formatDay, formatRange, todayInBerlin } from "./dates";
import { experienceNotices, publishedExperiences, recentReviewNews, reviewWindowDays } from "./home-sharing-experiences";
import { houseGuidePeople } from "./house-guide";
import { newsEmailKey, sendNewsEmail } from "./member-news";
import { reviewRemovalReasons, type ReviewRemovalReason } from "./experience-questions";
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

type NewsCopy = DirectCopy & { scenario: EmailScenario };
const firstName = (name: string | null) => name?.trim().split(/\s+/)[0];

export function stayNewsCopy({ kind, toHost, by, title, periods, arrangement }: StayNews): NewsCopy {
  const name = firstName(by) || (toHost ? "Your guest" : "Your host");
  const stay = [`“${title}”`, dates(periods)].filter(Boolean).join(", ");
  const link = { button: "See the stay", path: `/experiences/${arrangement}` };
  switch (kind) {
    case "recorded": return { scenario: "stay-recorded", heading: "A home found. ☀️",
      body: `${name} recorded your stay: ${stay}.\n\n${periods.every(({ ends_on: end }) => end !== null && end <= todayInBerlin()) ? "" : "Make yourself at home. "}If this isn’t right, please tell us.`,
      ...link, second: { button: "This isn’t right", path: `${link.path}?wrong=1` } };
    case "cancelled": return { scenario: "stay-cancelled", heading: "A stay was cancelled. 📅",
      body: `${name} cancelled the stay: ${stay}.${toHost ? "\n\nYou can put these dates back online." : ""}`, ...link };
    case "changed": return { scenario: "stay-changed", heading: "A stay has new dates. 📅",
      body: `${name} changed the dates. The stay is now: ${stay}.`, ...link };
    case "denied": return { scenario: "stay-denied", heading: "Did this stay happen? 📅",
      body: `${name} told us this one didn’t take place: ${stay}.\n\n${toHost
        ? "If that’s right, you can put free dates back online. If it did take place, you can still write your review."
        : "If it did take place, you can still write your review."}`, ...link };
  }
}

/** By Telegram, or by email when that didn't arrive. Safe to repeat with the same key. */
async function send(userId: string, noticeKey: string, news: NewsCopy, sticker?: string) {
  // Telegram was too busy last time and the email took over.
  if (await billingEmailAccepted(newsEmailKey(userId, noticeKey))) return;
  const { scenario, ...copy } = news;
  const outcome = await sendDirect(userId, noticeKey, chatId => directMessagePayload(chatId, copy), { sticker });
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
  await send(stay.guest_id, `stay-guest:${stayId}`, stayNewsCopy({ kind: "recorded", toHost: false, by: stay.host,
    title: stay.listing_title, periods, arrangement: stay.arrangement_id }), process.env.TELEGRAM_CONNECTION_STICKER_ID);
});

const tellTheOther = (stay: Stay, byHost: boolean, key: string, kind: StayNews["kind"], periods: Period[]) =>
  send(byHost ? stay.guest_id! : stay.host_id, key, stayNewsCopy({ kind, toHost: !byHost, by: byHost ? stay.host : stay.guest,
    title: stay.listing_title, periods, arrangement: stay.arrangement_id! }));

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

/* ---------------------------------------------------------------- reviews */

export type ReviewNews = { arrangement: string } & (
  | { kind: "invite" | "reminder"; toHost: boolean; lastDay: number }
  | { kind: "written"; by: string | null; lastDay: number }
  /** `both`: this person wrote one too, so theirs is visible as well. */
  | { kind: "out"; by: string | null; both: boolean }
  | { kind: "question"; by: string | null; question: string }
  /** `by`: the other member. `removed`: the reason, or null if the review stays. */
  | { kind: "decision"; toWriter: boolean; by: string | null; removed: ReviewRemovalReason | null }
);

export function reviewNewsCopy(news: ReviewNews): NewsCopy {
  const path = `/experiences/${news.arrangement}`;
  switch (news.kind) {
    case "invite": return { scenario: "review-invite", heading: news.toHost ? "How was sharing your home? 🏠" : "How was your stay? 🏠",
      body: "Every shared home has a little story. We’d love to hear yours.", button: "Share your experience ›", path };
    case "reminder": return { scenario: "review-reminder", heading: news.toHost ? "Still have a story to tell about sharing your home? ✍️" : "Still have a story to tell about your stay? ✍️",
      body: `You can write your review until ${formatDay(news.lastDay)}. A few words are enough.`, button: "Share your experience ›", path };
    case "written": return { scenario: "review-written", heading: `${firstName(news.by) ?? "The other member"} has written a review. ✍️`,
      body: `Write yours too and you can both read them straight away. You have until ${formatDay(news.lastDay)}. A few words are enough.`,
      button: "Write your review ›", path };
    case "out": return { scenario: "review-out", heading: news.both ? "Your reviews are out. 💬" : "You have a new review. 💬",
      body: `${news.by ? `${firstName(news.by)}’s review` : "The review of your stay"} is on your profile now${news.both ? " and yours is on theirs" : ""}. You can reply to it if you like.`,
      button: "Read the review ›", path };
    case "question": return { scenario: "review-question", heading: "We’d like to hear your side.",
      body: `${firstName(news.by) ?? "The other member"} reported your review and our team is looking into it. Before we decide, please tell us:\n\n${news.question}`,
      button: "Tell us your side ›", path };
    case "decision": {
      const name = firstName(news.by) ?? (news.toWriter ? "the other member" : "a former member");
      const review = news.toWriter ? `your review of ${name}` : `${name}’s review of you`;
      return { scenario: "review-decision", heading: news.removed ? "We removed a review." : "The review stays.",
        body: `${news.removed ? `Our team looked into ${review} and removed it because ${reviewRemovalReasons[news.removed].told}.`
          : `Our team looked into ${review}. It doesn’t break our rules, so it stays.${news.toWriter ? "" : " You can still reply to it."}`}\n\nIf you think we got this wrong, write to hello@simbacasa.com.`,
        // The stay page can be gone, the profile never is.
        button: "Your profile ›", path: "/profile" };
    }
  }
}

type Reported = { writer: string | null; subject_id: string; arrangement_id: string; writer_name: string | null; subject_name: string | null; question: string | null; asked: string | null };

async function reported(report: number) {
  const [row] = await getSql()<Reported[]>`SELECT r.author_id AS writer,r.subject_id,r.arrangement_id,a.name AS writer_name,s.name AS subject_name,p.writer_question AS question,p.writer_asked_at::text AS asked
    FROM reports p JOIN reviews r ON r.id=p.review_id JOIN users s ON s.id=r.subject_id LEFT JOIN users a ON a.id=r.author_id WHERE p.id=${report}`;
  return row;
}

/** HQ asks the writer of a reported review for their side. */
export const onWriterAsked = (report: number) => quietly(async () => {
  const review = await reported(report);
  if (!review?.writer || !review.question) return;
  await send(review.writer, `review-question:${report}:${review.asked}`,
    reviewNewsCopy({ kind: "question", arrangement: review.arrangement_id, by: review.subject_name, question: review.question }));
});

/** Both hear what HQ decided. A report that is opened and decided again is new. */
export const onReviewDecision = (report: number, removed: ReviewRemovalReason | null) => quietly(async () => {
  const review = await reported(report);
  if (!review) return;
  const [{ resolved_at: at }] = await getSql()<{ resolved_at: string }[]>`SELECT resolved_at FROM reports WHERE id=${report}`;
  const news = { kind: "decision", arrangement: review.arrangement_id, removed } as const;
  await send(review.subject_id, `review-decision:${report}:${at}`,
    reviewNewsCopy({ ...news, toWriter: false, by: review.writer_name }));
  if (review.writer) await send(review.writer, `review-decision:${report}:${at}`, reviewNewsCopy({ ...news, toWriter: true, by: review.subject_name }));
});

type LatestReview = { author: string | null; subject_id: string; end_day: number; total: number; hidden: boolean; available: boolean; former: boolean };

/** The review that was written last. Its reader is the one who hasn't seen the news on screen. */
async function latestReview(arrangement: string) {
  const [latest] = await getSql()<LatestReview[]>`
    SELECT a.name AS author,r.subject_id,r.hidden_at IS NOT NULL AS hidden,count(*) OVER ()::integer AS total,
      r.author_id IS NULL AS former,(r.author_id IS NULL OR (a.member_status='member' AND NOT a.is_banned)) AND s.member_status='member' AND NOT s.is_banned AS available,
      coalesce(r.kept_end_day,(SELECT max(ends_on)::integer FROM stays WHERE arrangement_id=${arrangement} AND cancelled_at IS NULL)) AS end_day
    FROM reviews r LEFT JOIN users a ON a.id=r.author_id JOIN users s ON s.id=r.subject_id
    WHERE r.arrangement_id=${arrangement}
      AND NOT EXISTS (SELECT 1 FROM stays WHERE arrangement_id=${arrangement} AND cancelled_at IS NULL AND denied)
    ORDER BY r.created_at DESC,r.id DESC LIMIT 1`;
  return latest?.available && !latest.hidden ? latest : null;
}

/** One of the two has written. The other can still write theirs. */
export const onReviewWritten = (arrangement: string) => quietly(async () => {
  const latest = await latestReview(arrangement);
  if (!latest || latest.former || latest.total !== 1 || todayInBerlin() >= latest.end_day + reviewWindowDays) return;
  await send(latest.subject_id, `review-written:${arrangement}`,
    reviewNewsCopy({ kind: "written", arrangement, by: latest.author, lastDay: latest.end_day + reviewWindowDays - 1 }));
});

/** Reviews of this stay became visible. */
export const onReviewsOut = (arrangement: string) => quietly(async () => {
  const latest = await latestReview(arrangement);
  if (!latest || !(await publishedExperiences(latest.subject_id, undefined, arrangement)).length) return;
  await send(latest.subject_id, `review-out:${arrangement}`,
    reviewNewsCopy({ kind: "out", arrangement, by: latest.author, both: latest.total > 1 }));
});

/** Daily (cron): invitations, the reminder, reviews that came out because the 14 days are over, and whatever didn't arrive. */
export async function sendReviewNews(now = new Date()) {
  const today = todayInBerlin(now);
  for (const { id, out } of await recentReviewNews(today)) await (out ? onReviewsOut(id) : onReviewWritten(id));
  for (const { id, user_id, as_host, end_day, kind } of await experienceNotices(today, 1000)) {
    await quietly(() => send(user_id, `experience:${id}:${kind}`,
      reviewNewsCopy({ kind, arrangement: id, toHost: as_host, lastDay: end_day + reviewWindowDays - 1 })));
  }
}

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

/** The guest hears once that they can read the house guide. */
export const onHouseGuideShared = (arrangement: string) => quietly(async () => {
  const people = await houseGuidePeople(arrangement);
  if (people) await send(people.guestId, `house-guide:${arrangement}`, { scenario: "house-guide", heading: "A house guide for your stay. 🏠",
    body: `${firstName(people.host) || "Your host"} shared the house guide for “${people.title}” with you.\n\nYou can read it until the last day of your stay.`,
    button: "Open the house guide", path: `/experiences/${arrangement}/guide` });
});

export const onGuestNoteLeft = (arrangement: string) => quietly(async () => {
  const people = await houseGuidePeople(arrangement);
  if (people?.note) await send(people.hostId, `house-guide-note:${arrangement}`, { scenario: "house-guide-note", heading: "A note from your guest. 💌",
    body: `${firstName(people.guest) || "Your guest"} left you a few words in “${people.title}”:\n\n${people.note}`,
    button: "See the stay", path: `/experiences/${arrangement}` });
});
