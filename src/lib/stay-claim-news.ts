/** Messages about stays a guest told us about, and "Did you find someone?" By Telegram, or by email when that didn't arrive. */
import { getSql } from "@/db";
import { billingEmailAccepted } from "./billing-email";
import { formatRange, todayInBerlin } from "./dates";
import { newsEmailKey, sendNewsEmail } from "./member-news";
import { outcomesToAsk } from "./post-outcomes";
import { claimIsOver, claimState, formatClaimPeriods, HOST_ANSWER_DAYS, type ClaimPeriod } from "./stay-claims";
import { directMessagePayload, sendDirect, type DirectCopy } from "./telegram-direct";
import type { EmailScenario } from "./transactional-email/render";

type Copy = DirectCopy & { scenario: EmailScenario };
type ClaimNews = { id: string; guest: string | null; host: string | null; title: string; periods: ClaimPeriod[]; arrangement: string | null;
  /** What the guest's searches still show as found although this stay doesn't cover it. */ found?: { startDay: number; endDay: number }[] };
/** How long a host doesn't get another message about the same guest. */
const HOST_MESSAGE_DAYS = 30;
const first = (name: string | null, otherwise: string) => name?.trim().split(/\s+/)[0] || otherwise;

export const claimNewsCopy = {
  /** To the host. */
  question: (claim: ClaimNews): Copy => {
    const guest = first(claim.guest, "A member");
    const over = claimIsOver(claim.periods);
    return { scenario: "stay-question", heading: `${over ? "Was" : "Is"} ${guest} your guest? 👋`,
      body: `${guest} told us they ${over ? "stayed" : "found a home"} with you: ${stay(claim)}.\n\nIs that right? Once you confirm it, ${over ? "you can both write a review." : "these dates go offline and you can both write a review after the stay."}`,
      button: "Have a look", path: `/stay-claims/${claim.id}` };
  },
  /** To the guest. */
  confirmed: (claim: ClaimNews): Copy => ({ scenario: "stay-recorded", heading: "Your stay is confirmed. ☀️",
    body: `${first(claim.host, "Your host")} confirmed your stay: ${stay(claim)}.${stillFound(claim)}`, button: "See the stay", path: `/experiences/${claim.arrangement}` }),
  declined: (claim: ClaimNews): Copy => ({ scenario: "stay-answer", heading: "Your stay isn’t confirmed. 📅",
    body: `${first(claim.host, "Your host")} told us this one isn’t right: ${stay(claim)}.\n\nIf you did agree on it, our team can have a look.${stillFound(claim)}`,
    button: "Ask our team", path: `/stay-claims/${claim.id}` }),
  quiet: (claim: ClaimNews): Copy => ({ scenario: "stay-answer", heading: "Still waiting for an answer. ⏳",
    body: `${first(claim.host, "Your host")} hasn’t confirmed your stay yet: ${stay(claim)}.\n\nIt may help to send them a message. Our team can also have a look.`,
    button: "Ask our team", path: `/stay-claims/${claim.id}` }),
  teamConfirmed: (claim: ClaimNews): Copy => ({ scenario: "stay-recorded", heading: "Your stay is confirmed. ☀️",
    body: `Our team had a look and recorded your stay: ${stay(claim)}.${stillFound(claim)}`, button: "See the stay", path: `/experiences/${claim.arrangement}` }),
  teamClosed: (claim: ClaimNews): Copy => ({ scenario: "stay-answer", heading: "We couldn’t confirm your stay. 📅",
    body: `Our team had a look at this one and couldn’t confirm it: ${stay(claim)}.\n\nIf there’s something we should know, write to us.${stillFound(claim)}`,
    button: "Contact us", path: "/contact" }),
  /** To the host, once our team has decided. */
  teamTellsHost: (claim: ClaimNews): Copy => ({ scenario: "stay-added", heading: "We recorded a stay at your home. 📅",
    body: `${first(claim.guest, "A member")} asked our team to have a look and we recorded their stay: ${stay(claim)}.\n\nIf this isn’t right, write to us.`,
    button: "See the stay", path: `/experiences/${claim.arrangement}`, second: { button: "Contact us", path: "/contact" } }),
};

function stay({ title, periods }: ClaimNews) { return `“${title}”, ${formatClaimPeriods(periods)}`; }
function stillFound({ found }: ClaimNews) {
  return found?.length ? `\n\nYour search still shows ${formatClaimPeriods(found)} as found. Still need a home then? Tap “Restore dates” on My Posts.` : "";
}

export function outcomeCopy({ id, kind, title, city, startDay, endDay }: { id: string; kind: "offer" | "search"; title: string; city: string; startDay: number; endDay: number }): Copy {
  const path = `/found/${id}`;
  const no = { button: "No, not this time", path: `${path}?answer=no` };
  return kind === "offer" ? { scenario: "home-outcome", heading: "Did you find someone? 🔑",
    body: `The dates of “${title}” have passed: ${formatRange(startDay, endDay)}. Did someone stay with you?\n\nTell us who it was. If it was a SimbaCasa member, you can both write a review.`,
    button: "Yes, someone stayed", path, second: no }
    : { scenario: "search-outcome", heading: "Did you find a home? 🔑",
      body: `The dates of your search in ${city} have passed: ${formatRange(startDay, endDay)}. Did you find a place to stay?\n\nIf it was with a SimbaCasa member, tell us whose home it was. Then you can both write a review.`,
      button: "Yes, I found a home", path, second: no };
}

async function send(userId: string, key: string, { scenario, ...copy }: Copy, sticker?: string) {
  // Telegram was too busy last time and the email took over.
  if (await billingEmailAccepted(newsEmailKey(userId, key))) return;
  const outcome = await sendDirect(userId, key, chatId => directMessagePayload(chatId, copy), { sticker });
  if (outcome === "unreachable" || outcome === "retry") await sendNewsEmail(userId, key, scenario, copy.body, copy.path);
}

/** Tells whoever has to hear where this claim stands now. Safe to repeat. */
export async function tellAboutClaim(id: string) {
  try {
    const [row] = await getSql()<(ClaimNews & { guest_id: string; host_id: string; answer: "confirmed" | "declined" | null; answered_by: "host" | "team" | null;
      team_asked_at: Date | null; created_at: Date | string; stay_id: number | null; guest_active: boolean; question: string })[]>`
      SELECT c.id,c.guest_id,c.host_id,g.name AS guest,h.name AS host,c.listing_title AS title,c.periods,c.arrangement_id AS arrangement,
        c.answer,c.answered_by,c.team_asked_at,c.created_at,(SELECT min(s.id) FROM stays s WHERE s.arrangement_id=c.arrangement_id) AS stay_id,
        g.member_status='member' AND NOT g.is_banned AS guest_active,
        md5(c.guest_id) || ':' || floor(extract(epoch FROM c.created_at)/${HOST_MESSAGE_DAYS * 86_400})::text || ':' ||
          (SELECT count(*) FROM stay_claims y WHERE y.guest_id=c.guest_id AND y.host_id=c.host_id AND y.answer='confirmed')::text AS question,
        (SELECT jsonb_agg(jsonb_build_object('startDay',f.start_day,'endDay',f.end_day) ORDER BY f.start_day)
          FROM housing_request_periods f JOIN housing_requests q ON q.id=f.request_id
          WHERE q.seeker_id=c.guest_id AND q.status IN ('open','paused','found') AND f.kind='covered' AND f.end_day>${todayInBerlin()}
            AND EXISTS (SELECT 1 FROM jsonb_to_recordset(c.periods) AS p("startDay" integer,"endDay" integer)
              WHERE p."startDay"<f.end_day AND coalesce(p."endDay",2147483647)>f.start_day)
            AND (c.answer IS DISTINCT FROM 'confirmed' OR NOT EXISTS (SELECT 1 FROM jsonb_to_recordset(c.periods) AS p("startDay" integer,"endDay" integer)
              WHERE p."startDay"<=f.start_day AND coalesce(p."endDay",2147483647)>=f.end_day))) AS found
      FROM stay_claims c JOIN users g ON g.id=c.guest_id JOIN users h ON h.id=c.host_id WHERE c.id=${id}`;
    if (!row || !row.guest_active) return;
    const byTeam = row.answered_by === "team";
    switch (claimState({ answer: row.answer, answeredBy: row.answered_by, teamAskedAt: row.team_asked_at })) {
      case "waiting":
        // One message per guest, however often they correct the dates, take it back or ask again. My Posts always shows the
        // current question. Once the host has confirmed a stay of theirs, the next one is news again.
        await send(row.host_id, `stay-claim:${row.question}`, claimNewsCopy.question(row));
        if (Date.now() - new Date(row.created_at).getTime() >= HOST_ANSWER_DAYS * 86_400_000) await send(row.guest_id, `stay-claim-quiet:${id}`, claimNewsCopy.quiet(row));
        break;
      case "declined": await send(row.guest_id, `stay-claim-no:${id}`, claimNewsCopy.declined(row)); break;
      case "closed": await send(row.guest_id, `stay-claim-closed:${id}`, claimNewsCopy.teamClosed(row)); break;
      case "confirmed":
        // The same key as when a host records a stay, so the guest hears about it once.
        if (row.stay_id) await send(row.guest_id, `stay-guest:${row.stay_id}`, byTeam ? claimNewsCopy.teamConfirmed(row) : claimNewsCopy.confirmed(row),
          process.env.TELEGRAM_CONNECTION_STICKER_ID);
        if (byTeam) await send(row.host_id, `stay-claim-team:${id}`, claimNewsCopy.teamTellsHost(row));
        break;
      case "team": break;
    }
  } catch (error) {
    console.warn("Could not send news about a claimed stay:", error instanceof Error ? error.message : error);
  }
}

/** Daily (cron): anything from the last week that didn't arrive, and hosts who haven't answered. */
export async function retryClaimNews() {
  const rows = await getSql()<{ id: string }[]>`SELECT id FROM stay_claims
    WHERE created_at>now()-interval '7 days' OR answered_at>now()-interval '7 days' ORDER BY created_at,id`;
  for (const { id } of rows) await tellAboutClaim(id);
}

/** Daily (cron), after the posts whose dates have passed were closed. */
export async function askAboutEndedPosts() {
  const due = await outcomesToAsk(1000);
  for (const question of due) await send(question.userId, `post-outcome:${question.id}`, outcomeCopy(question));
  return due.length;
}
