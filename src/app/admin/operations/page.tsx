import Link from "next/link";
import { getSql } from "@/db";
import { hqPageAdmin, hqCanReadConcerns, hqCanWrite } from "@/lib/hq-session";
import { formatDay, formatRange, todayInBerlin } from "@/lib/dates";
import { formatOpenEnded } from "@/lib/open-ended-availability";
import { hqActionLabel, hqNoticeLabel, hqPostKeyLabel, hqReasonLabel, hqStatusLabel } from "@/lib/hq-labels";
import { freePostingText } from "@/lib/launch-copy";
import { postModerationHistory } from "@/lib/post-moderation";
import { hidingReasons, isHidingReason } from "@/lib/post-moderation-policy";
import { experienceAnswerLabels, experienceQuestions } from "@/lib/experience-questions";
import { againLabel } from "@/components/experience-breakdown";
import { reviewWindowDays, type ExperienceReview } from "@/lib/home-sharing-experiences";
import { z } from "zod";
import { claimsForTeam, formatClaimPeriods } from "@/lib/stay-claims";
import { HqActions } from "@/components/admin-actions";
import { telegramPostNeedsUs } from "@/lib/hq-work";
import { HqDataRetention } from "@/components/hq-data-retention";

export const dynamic = "force-dynamic";
export const metadata = { title: "Operations · SimbaCasa HQ", robots: { index: false, follow: false } };

const labels = {
  offers: "Home offers",
  searches: "Home searches",
  connections: "Stays",
  experiences: "Public Stay Reviews",
  telegram: "Telegram",
  retention: "Data clean-up",
  settings: "Settings and log",
};

const pageSize = 50;

function operationsUrl(section: string, params: Record<string, string | undefined> = {}) {
  const values = new URLSearchParams({ tab: section });
  for (const [key, value] of Object.entries(params)) if (value) values.set(key, value);
  return `/admin/operations?${values}`;
}

const money = (cents: number, currency = "EUR") => new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(cents / 100);
const date = (value: string | Date | number) => new Date(value).toLocaleDateString("en-GB", { timeZone: "Europe/Berlin" });

const dateTime = (value: string | Date) => new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
const memberUrl = (id: string) => `/admin?${new URLSearchParams({ view: "members", member: id })}#member-detail`;
const telegramStates: Record<string, string> = { sent: "Yes", removed: "Taken down", unknown: "Not sure, please check", failed: "No, Telegram refused it", pending: "Being sent" };

/** Only worth a line when something is off. */
function TelegramState({ state }: { state: string | null }) {
  return (state === "failed" || state === "unknown") && <div>{state === "failed" ? "Not in the Telegram group" : "Telegram post not confirmed"}</div>;
}

export default async function HqOperationsPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; status?: string; offer?: string; search?: string; page?: string; arrangement?: string }> }) {
  const admin = await hqPageAdmin(true);
  const { tab, q, status, offer, search, arrangement, page: pageParam } = await searchParams;
  const page = pageParam && /^[1-9][0-9]{0,5}$/.test(pageParam) ? Number(pageParam) : 1;
  const offset = (page - 1) * pageSize;
  const listUrl = (section: string, record: Record<string, string> = {}) =>
    operationsUrl(section, { q, status, page: page > 1 ? String(page) : undefined, ...record });
  const section = tab && Object.hasOwn(labels, tab) ? tab as keyof typeof labels : "offers";
  const term = `%${(q ?? "").trim().slice(0, 100)}%`;
  const db = getSql();
  const today = todayInBerlin();
  let body;

  if (section === "offers") {
    const offerId = offer && /^\d{1,9}$/.test(offer) ? Number(offer) : null;
    const [selected] = offerId ? await db`
      SELECT title, description, summary, city, neighbourhood, status, host_id FROM listings WHERE id=${offerId}
    ` : [];
    const rows = await db`
      WITH matching AS (SELECT l.id, l.title, l.city, l.neighbourhood, l.currency, l.price_night_cents, l.price_week_cents,
             l.price_month_cents, l.fixed_stay_cents, l.fair_rent_pledged_at, l.created_at, l.availability_confirmed_at,
             l.open_ended_start_day, l.min_nights, l.host_id, u.name AS host, p.state AS telegram,
             EXISTS (SELECT 1 FROM reports r WHERE r.listing_id=l.id AND r.status='open') AS reported,
             CASE WHEN l.status='published' AND l.open_ended_start_day IS NULL AND NOT EXISTS (
               SELECT 1 FROM availability_blocks a WHERE a.listing_id=l.id AND a.end_day > ${today}
             ) THEN 'expired' ELSE l.status END AS status,
             ARRAY(SELECT a.start_day FROM availability_blocks a WHERE a.listing_id=l.id ORDER BY a.start_day) AS starts,
             ARRAY(SELECT a.end_day FROM availability_blocks a WHERE a.listing_id=l.id ORDER BY a.start_day) AS ends
        FROM listings l JOIN users u ON u.id=l.host_id
        LEFT JOIN telegram_posts p ON p.post_key='offer:' || l.id
       WHERE (l.title ILIKE ${term} OR l.city ILIKE ${term} OR u.name ILIKE ${term})
      )
      SELECT * FROM matching
      WHERE ${status ?? ""} = '' OR (${status ?? ""} = 'reported' AND reported) OR status = ${status ?? ""}
      ORDER BY created_at DESC, id DESC LIMIT ${pageSize + 1} OFFSET ${offset}
    `;
    body = <>{selected && <article className="mb-6 space-y-3 border-y border-line-strong py-5">
        <h2 className="v6-h2">{selected.title}</h2>
        <p>{[selected.city, selected.neighbourhood, hqStatusLabel(selected.status)].filter(Boolean).join(" · ")}</p>
        <p className="whitespace-pre-wrap">{selected.description ?? selected.summary ?? "No description."}</p>
        <ListingModeration kind="offer" id={offerId!} hidden={selected.status === "hidden"} canWrite={hqCanWrite(admin)} />
        <PostLinks kind="offer" id={offerId!} member={selected.host_id} returnUrl={listUrl(section)} />
      </article>}
      <Filters tab={section} q={q} status={status} options={["published","paused","expired","taken","hidden","reported"]} />
      <Table columns={["Home", "Host", "Price and dates", "Status", "Posted"]} rows={rows.slice(0, pageSize).map(row => [
        <Link key="offer" className="v6-link" href={listUrl(section, { offer: String(row.id) })}>{row.title}</Link>,
        <div key="host"><Link className="v6-link" href={memberUrl(row.host_id)}>{row.host ?? "No name"}</Link><div>{[row.city, row.neighbourhood].filter(Boolean).join(" · ")}</div></div>,
        <div key="rates">{[[row.price_night_cents,"night"],[row.price_week_cents,"week"],[row.price_month_cents,"month"],[row.fixed_stay_cents,"stay"]]
          .filter(([amount]) => amount != null).map(([amount, unit]) => `${money(Number(amount), row.currency)} / ${unit}`).join(" · ")}
          <div>{[...row.starts.map((start: number, i: number) => formatRange(start, row.ends[i])),
            ...(row.open_ended_start_day === null ? [] : [formatOpenEnded(row.open_ended_start_day, row.min_nights)])].join(" · ") || "No dates"}</div></div>,
        <div key="status"><span className="font-medium">{hqStatusLabel(row.status)}</span>
          {row.reported && <div><Link className="v6-link" href={`/admin?view=reports&offer=${row.id}`}>Reported</Link></div>}
          <TelegramState state={row.telegram} />{row.fair_rent_pledged_at && <div>Fair Rent Pledge</div>}</div>,
        <div key="posted">{date(Number(row.created_at))}{row.availability_confirmed_at && <div className="text-ink-muted">Confirmed {date(row.availability_confirmed_at)}</div>}</div>,
      ])} />
      <Pagination page={page} count={rows.length} href={next => listUrl(section, { page: String(next) })} /></>;
  } else if (section === "searches") {
    const searchId = search && /^\d{1,9}$/.test(search) ? Number(search) : null;
    const [selected] = searchId ? await db`
      SELECT city, areas, note, status, seeker_id FROM housing_requests WHERE id=${searchId}
    ` : [];
    const rows = await db`
      WITH matching AS (SELECT s.id,s.seeker_id,s.created_at,s.city,s.areas,s.currency,s.max_budget_cents,s.budget_period,s.guests,s.check_in,s.check_out,s.open_ended_minimum_nights,
             s.requested_periods,s.availability_confirmed_at,u.name,p.state AS telegram,
             CASE WHEN s.status='open' AND s.check_out <= ${today} THEN 'expired' ELSE s.status END AS status
      FROM housing_requests s JOIN users u ON s.seeker_id=u.id
      LEFT JOIN telegram_posts p ON p.post_key='search:' || s.id
      WHERE s.city ILIKE ${term} OR u.name ILIKE ${term})
      SELECT * FROM matching WHERE ${status ?? ""} = '' OR status = ${status ?? ""}
      ORDER BY created_at DESC, id DESC LIMIT ${pageSize + 1} OFFSET ${offset}
    `;
    body = <>{selected && <article className="mb-6 space-y-3 border-y border-line-strong py-5">
        <h2 className="v6-h2">Home search in {selected.city}</h2>
        <p>{[...selected.areas, hqStatusLabel(selected.status)].filter(Boolean).join(" · ")}</p>
        <p className="whitespace-pre-wrap">{selected.note ?? "No description."}</p>
        <ListingModeration kind="search" id={searchId!} hidden={selected.status === "hidden"} canWrite={hqCanWrite(admin)} />
        <PostLinks kind="search" id={searchId!} member={selected.seeker_id} returnUrl={listUrl(section)} />
      </article>}
      <Filters tab={section} q={q} status={status} options={["open","paused","found","expired","closed","hidden"]} />
      <Table columns={["Search", "Member", "Dates and budget", "Status", "Posted"]} rows={rows.slice(0, pageSize).map(row => [
        <Link key="search" className="v6-link" href={listUrl(section, { search: String(row.id) })}>{[`Looking in ${row.city}`, ...row.areas].join(" · ")}</Link>, <Link key="member" className="v6-link" href={memberUrl(row.seeker_id)}>{row.name ?? "No name"}</Link>,
        <div key="dates">{row.check_out === null ? formatOpenEnded(row.check_in, row.open_ended_minimum_nights) : (row.requested_periods ?? [{startDay: row.check_in, endDay: row.check_out}]).map(({startDay, endDay}: {startDay: number; endDay: number}) => formatRange(startDay, endDay)).join(" · ") || "No dates remaining"}<br />
          {row.max_budget_cents == null ? "No budget" : `${money(row.max_budget_cents, row.currency)} / ${row.budget_period ?? "period"}`} · {row.guests} {row.guests === 1 ? "person" : "people"}</div>,
        <div key="status"><span className="font-medium">{hqStatusLabel(row.status)}</span><TelegramState state={row.telegram} /></div>,
        <div key="posted">{date(Number(row.created_at))}{row.availability_confirmed_at && <div className="text-ink-muted">Confirmed {date(row.availability_confirmed_at)}</div>}</div>,
      ])} />
      <Pagination page={page} count={rows.length} href={next => listUrl(section, { page: String(next) })} /></>;
  } else if (section === "connections") {
    const claims = await claimsForTeam();
    const rows = await db`
      WITH confirmed AS (
        SELECT min(s.id) AS id, max(s.arrangement_id::text) AS arrangement_id, max(s.listing_title) AS listing_title,
          count(s.ends_on)=count(*) AND max(s.ends_on)<=${today} AS completed,
          CASE WHEN count(DISTINCT s.listing_id) = 1 THEN min(s.listing_id) END AS listing_id, min(s.starts_on) AS starts_on,
          max(s.ends_on) AS ends_on, min(s.created_at) AS created_at, max(h.name) AS host, max(g.name) AS guest
        FROM stays s JOIN users h ON h.id=s.host_id JOIN users g ON g.id=s.guest_id
        WHERE s.cancelled_at IS NULL AND NOT s.denied
        GROUP BY coalesce(s.arrangement_id::text, 'historical:' || s.id::text)
      ) SELECT * FROM confirmed ORDER BY created_at DESC
    `;
    const months = new Map<string, number>();
    for (const row of rows) {
      const month = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "Europe/Berlin" }).format(new Date(row.created_at));
      months.set(month, (months.get(month) ?? 0) + 1);
    }
    const memberLink = (id: string, name: string | null) => <Link className="v6-link" href={memberUrl(id)}>{name ?? "No name"}</Link>;
    body = <>{claims.length > 0 && <section className="mb-8 space-y-3" aria-labelledby="unconfirmed-stays">
        <h2 id="unconfirmed-stays" className="v6-h2">Stays to look into</h2>
        <p className="text-sm text-ink-muted">A guest told us about these stays and the host didn’t confirm them. Ask both before you decide. Once recorded, a stay counts and both can write a review.</p>
        <div className="divide-y divide-line-strong border-y border-line-strong">{claims.map(claim => <article key={claim.id} className="max-w-prose space-y-2 py-5 text-sm">
          <h3 className="font-display text-xl text-petrol">{claim.listing_id === null ? claim.title : <Link className="v6-link" href={operationsUrl("offers", { offer: String(claim.listing_id) })}>{claim.title}</Link>}</h3>
          <p>{formatClaimPeriods(claim.periods)}</p>
          <p>Guest: {memberLink(claim.guest_id, claim.guest)} · Host: {memberLink(claim.host_id, claim.host)}</p>
          <p>{claim.declined ? "The host said this isn’t right." : "The host hasn’t answered."} {claim.contacted ? "The guest opened the host’s contact on SimbaCasa." : "The guest never opened the host’s contact on SimbaCasa."} Asked us on {date(claim.asked_at)}.</p>
          {claim.note && <div><p className="font-medium">The guest’s note</p><p className="whitespace-pre-wrap break-words">{claim.note}</p></div>}
          {hqCanWrite(admin) && <form method="post" action="/api/admin/stay-claims">
            <input type="hidden" name="id" value={claim.id} />
            <label className="block">Reason<input name="reason" className="field" maxLength={500} required /></label>
            <div className="mt-2 flex flex-wrap gap-2">
              <button name="action" value="confirm" className="btn btn-primary">Record this stay</button>
              <button name="action" value="close" className="btn btn-secondary">Can’t confirm it</button>
            </div>
          </form>}
        </article>)}</div>
      </section>}
      <h2 className="v6-h2">Successful home connections per month.</h2>
      <p className="my-2 text-sm text-ink-muted">Confirmed arrangements between members. Each new arrangement counts once. Older stay records are counted individually where their relationship is unknown.</p>
      <Table columns={["Month", "Confirmed arrangements"]} rows={[...months]} />
      <h2 className="v6-h2 mb-2 mt-6">Recent confirmed arrangements</h2>
      <Table columns={["Offer", "Host", "Guest", "Date range", "Recorded", "Reviews"]} rows={rows.slice(0, 100).map(row => [
        row.listing_id ? <Link key="offer" className="v6-link" href={operationsUrl("offers", { offer: String(row.listing_id) })}>{row.listing_title}</Link> : row.listing_title,row.host ?? "Host",row.guest ?? "Guest",
        row.starts_on == null || row.ends_on == null ? "No dates recorded" : formatRange(row.starts_on,row.ends_on),date(row.created_at),
        row.completed && row.arrangement_id
          ? <Link key="reviews" className="v6-link" href={operationsUrl("experiences", { arrangement: row.arrangement_id })}>View reviews</Link> : null,
      ])} /></>;
  } else if (section === "experiences") {
    const selected = z.uuid().safeParse(arrangement);
    const disputed = status === "disputed";
    const unseenNo = status === "no";
    const [arrangements, metrics, history] = await Promise.all([
      arrangement !== undefined && !selected.success ? [] : db<{
        id: string; title: string; host: string | null; guest: string | null;
        start_day: number | null; end_day: number | null; completed: boolean; denied_by: string[]; all_cancelled: boolean;
      }[]>`
        WITH grouped AS (
          SELECT s.arrangement_id AS id, max(s.listing_title) AS title, max(h.name) AS host, max(g.name) AS guest,
            min(s.starts_on) FILTER (WHERE s.cancelled_at IS NULL) AS start_day,
            max(s.ends_on) FILTER (WHERE s.cancelled_at IS NULL) AS end_day,
            count(*) FILTER (WHERE s.cancelled_at IS NULL) > 0
              AND count(*) FILTER (WHERE s.cancelled_at IS NULL AND s.ends_on IS NULL) = 0
              AND coalesce(max(s.ends_on) FILTER (WHERE s.cancelled_at IS NULL) <= ${today}, false) AS completed,
            bool_and(s.cancelled_at IS NOT NULL) AS all_cancelled,
            array_remove(ARRAY[
              CASE WHEN bool_or(s.denied AND s.cancelled_at IS NULL AND s.host_denied_at IS NOT NULL) THEN 'host' END,
              CASE WHEN bool_or(s.denied AND s.cancelled_at IS NULL AND s.guest_denied_at IS NOT NULL) THEN 'guest' END], NULL) AS denied_by
          FROM stays s JOIN users h ON h.id=s.host_id LEFT JOIN users g ON g.id=s.guest_id
          WHERE s.arrangement_id IS NOT NULL
            ${selected.success ? db`AND s.arrangement_id=${selected.data}` : db``}
          GROUP BY s.arrangement_id
        )
        SELECT * FROM grouped a WHERE ${disputed ? db`cardinality(a.denied_by)>0 AND` : unseenNo ? db`` : db`a.completed OR`}
          EXISTS (SELECT 1 FROM reviews r WHERE r.arrangement_id=a.id ${unseenNo ? db`AND r.recommendation='no' AND r.hq_seen_at IS NULL` : db``})
        ORDER BY a.end_day DESC NULLS LAST, a.id LIMIT ${pageSize + 1} OFFSET ${selected.success ? 0 : offset}
      `,
      db`
        WITH eligible AS (
          SELECT arrangement_id,max(host_id) AS host_id,max(guest_id) AS guest_id
          FROM stays WHERE arrangement_id IS NOT NULL AND cancelled_at IS NULL AND NOT denied AND guest_id IS NOT NULL
          GROUP BY arrangement_id HAVING count(ends_on)=count(*) AND max(ends_on)<=${today}
        ), participants AS (
          SELECT e.arrangement_id,x.role,x.member FROM eligible e
          CROSS JOIN LATERAL (VALUES ('host',e.host_id),('guest',e.guest_id)) AS x(role,member)
        )
        SELECT p.role,count(*)::integer AS eligible,count(r.id)::integer AS submitted,
          count(*) FILTER (WHERE r.recommendation='absolutely')::integer AS again,
          count(*) FILTER (WHERE r.answers->>2 IS NOT NULL)::integer AS communication_answers,
          count(*) FILTER (WHERE r.answers->>3 IS NOT NULL)::integer AS fairness_answers,
          count(*) FILTER (WHERE r.answers->>0 IS NOT NULL OR r.answers->>3 IS NOT NULL)::integer AS care_answers,
          count(*) FILTER (WHERE r.answers->>2 IN ('partly','no'))::integer AS communication,
          count(*) FILTER (WHERE p.role='guest' AND r.answers->>3 IN ('partly','no'))::integer AS fairness,
          count(*) FILTER (WHERE p.role='host' AND (r.answers->>0 IN ('partly','no') OR r.answers->>3 IN ('partly','no')))::integer AS care
        FROM participants p LEFT JOIN reviews r ON r.arrangement_id=p.arrangement_id AND r.author_id=p.member
        GROUP BY p.role
      `,
      db`SELECT actor_id,action,target,reason,created_at FROM hq_audit
         WHERE action IN ('experience-hide','experience-restore','experience-remove-reply','experience-seen','stay-counts') ORDER BY created_at DESC LIMIT 100`,
    ]);
    const displayed = arrangements.slice(0, pageSize);
    const arrangementIds = displayed.map(row => row.id);
    const [reviews, concerns] = arrangementIds.length ? await Promise.all([
      db<{
        id: number; arrangement_id: string; by_host: boolean; answers: ExperienceReview["answers"];
        recommendation: ExperienceReview["recommendation"]; body: string; reply: string | null; author: string | null; subject: string | null; hq_seen_at: Date | null;
        author_visible: boolean; created_at: Date; published_at: Date | null; hidden_at: Date | null;
      }[]>`
        SELECT r.id,r.arrangement_id,coalesce(r.kept_by_host,r.author_id=s.host_id) AS by_host,r.answers,r.recommendation,r.body,r.reply,r.hq_seen_at,
          coalesce(u.name,'Former member') AS author,about.name AS subject,r.author_id IS NULL OR (u.member_status='member' AND NOT u.is_banned) AS author_visible,
          r.created_at,r.published_at,r.hidden_at
        FROM reviews r JOIN stays s ON s.id=r.stay_id LEFT JOIN users u ON u.id=r.author_id JOIN users about ON about.id=r.subject_id
        WHERE r.arrangement_id IN ${db(arrangementIds)} ORDER BY r.created_at,r.id
      `,
      db<{ id: number; arrangement_id: string }[]>`
        SELECT f.id,s.arrangement_id FROM stay_feedback f JOIN stays s ON s.id=f.stay_id
        WHERE s.arrangement_id IN ${db(arrangementIds)} AND (f.concern_only OR f.flag_open)
        ORDER BY f.created_at DESC
      `,
    ]) : [[], []];
    const reviewTimestamp = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" });
    const proportion = (value: number, total: number) => total ? `${Math.round(100 * value / total)}% (${value}/${total})` : "No responses";
    body = <>
      {(arrangement !== undefined || disputed || unseenNo) && <Link className="v6-link" href={operationsUrl("experiences")}>All stay reviews</Link>}
      {displayed.length === 0 && <p className="my-4 text-ink-muted">No reviewable stays found.</p>}
      <div className={displayed.length ? "my-4 divide-y divide-line-strong border-y border-line-strong" : ""}>{displayed.map(stay => {
        const deadline = stay.completed && stay.end_day !== null ? stay.end_day + reviewWindowDays : null;
        const submitted = reviews.filter(row => row.arrangement_id === stay.id);
        const roles = [
          { label: "Host review", member: stay.host, rows: submitted.filter(row => row.by_host) },
          { label: "Guest review", member: stay.guest, rows: submitted.filter(row => !row.by_host) },
        ];
        return <article key={stay.id} className="space-y-3 py-6">
          <h2 className="v6-h2 text-petrol">{stay.title}{stay.all_cancelled && " · Cancelled"}</h2>
          {stay.start_day !== null && stay.end_day !== null && <p className="text-sm text-ink-muted">{formatRange(stay.start_day, stay.end_day)}</p>}
          {stay.denied_by.length > 0 && <div className="space-y-2 text-sm">
            <p className="font-medium">{stay.denied_by.length === 2 ? "Both members say" : `The ${stay.denied_by[0]} says`} this stay didn’t take place. It doesn’t count and its reviews aren’t shown.</p>
            {hqCanWrite(admin) && <details>
              <summary className="cursor-pointer">It did take place</summary>
              <form method="post" action="/api/admin/experiences" className="mt-2">
                <input type="hidden" name="arrangement" value={stay.id} />
                <input type="hidden" name="action" value="stay-counts" />
                <label className="block text-sm">Reason<input name="reason" className="field" maxLength={500} required /></label>
                <button className="btn btn-secondary mt-2">Count this stay</button>
              </form>
            </details>}
          </div>}
          <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2">{roles.map(role => <section key={role.label} className="space-y-2">
            <h3 className="v6-h3">{role.label}{role.member && <> · {role.member}</>}</h3>
            {role.rows.length === 0 && <p className="text-sm text-ink-muted">
              {deadline === null || today >= deadline ? "No review submitted" : "Awaiting review"}
            </p>}
            {role.rows.map(row => {
              const published = stay.completed && (row.published_at !== null || (deadline !== null && today >= deadline));
              const visibility = row.hidden_at ? "Hidden by HQ" : !row.author_visible ? "Author unavailable"
                : stay.denied_by.length ? "Not shown" : published ? "Published" : stay.completed ? "Awaiting publication" : "Stay incomplete";
              return <div key={row.id} className="space-y-2 text-sm">
                <p className="flex flex-wrap items-center gap-x-3 font-medium">{visibility}
                  {row.recommendation === "no" && !row.hq_seen_at && <span className="bg-gold px-1.5 font-retro text-lg leading-tight text-petrol-deep">To look at</span>}</p>
                <p className="text-ink-muted">Submitted {reviewTimestamp.format(new Date(row.created_at))}</p>
                {published && !stay.denied_by.length && <p className="text-ink-muted">Publication {row.published_at ? reviewTimestamp.format(new Date(row.published_at))
                  : deadline !== null ? <>{formatDay(deadline)} · Review window ended</> : null}</p>}
                {visibility === "Awaiting publication" && deadline !== null && <p>Publishes when both review or on {formatDay(deadline)}.</p>}
                <p className="font-medium">{againLabel(row.recommendation, row.subject?.trim().split(/\s+/)[0] || "this member", row.by_host ? "guest" : "host")}</p>
                {row.body && <p className="whitespace-pre-wrap break-words font-display text-base leading-relaxed">{row.body}</p>}
                {row.reply && <p className="whitespace-pre-wrap break-words">Reply: {row.reply}</p>}
                {row.answers.some(Boolean) && <dl className="text-ink-muted">{experienceQuestions[row.by_host ? "host" : "guest"].map((question, index) => {
                  const answer = row.answers[index];
                  return answer && <div key={question}><dt className="inline">{question}</dt> <dd className="inline font-medium text-ink">{experienceAnswerLabels[answer]}</dd></div>;
                })}</dl>}
                {hqCanWrite(admin) && row.recommendation === "no" && !row.hq_seen_at && <form method="post" action="/api/admin/experiences">
                  <input type="hidden" name="id" value={row.id} />
                  <input type="hidden" name="action" value="seen" />
                  <button className="btn btn-primary">I’ve looked at this “No”</button>
                </form>}
                {hqCanWrite(admin) && <details>
                  <summary className="cursor-pointer">Moderation actions</summary>
                  <form method="post" action="/api/admin/experiences" className="mt-2">
                    <input type="hidden" name="id" value={row.id} />
                    <input type="hidden" name="action" value={row.hidden_at ? "restore" : "hide"} />
                    <label className="block text-sm">Reason<input name="reason" className="field" maxLength={500} required /></label>
                    <button className="btn btn-secondary mt-2">{row.hidden_at ? "Restore review" : "Hide review"}</button>
                  </form>
                  {row.reply && <form method="post" action="/api/admin/experiences" className="mt-2">
                    <input type="hidden" name="id" value={row.id} />
                    <input type="hidden" name="action" value="remove-reply" />
                    <label className="block text-sm">Reason<input name="reason" className="field" maxLength={500} required /></label>
                    <button className="btn btn-secondary mt-2">Remove reply</button>
                  </form>}
                </details>}
              </div>;
            })}
          </section>)}</div>
          {hqCanReadConcerns(admin) && concerns.filter(row => row.arrangement_id === stay.id).map(row =>
            <Link key={row.id} href={`/admin?view=reports&supportTab=stays#feedback-${row.id}`} className="v6-link block">Confidential concern</Link>)}
        </article>;
      })}</div>
      {arrangement === undefined && <Pagination page={page} count={arrangements.length} href={next => listUrl(section, { page: String(next) })} />}
      <h2 className="v6-h2 mt-5">Community feedback</h2>
      <Table columns={["Role","Participation","Would share again","Communication concerns","Fairness concerns","Care concerns"]}
        rows={metrics.map(row => [row.role,proportion(row.submitted,row.eligible),proportion(row.again,row.submitted),
          proportion(row.communication,row.communication_answers),row.role === "guest" ? proportion(row.fairness,row.fairness_answers) : "Guest question",
          row.role === "host" ? proportion(row.care,row.care_answers) : "Host questions"])} />
      <h2 className="v6-h2 mt-5">Moderation history</h2>
      <Table columns={["Review","Action","Staff","Reason","Date"]} rows={history.map(row => [row.target,hqActionLabel(row.action),row.actor_id,row.reason,date(row.created_at)])} />
    </>;
  } else if (section === "telegram") {
    const attention = status === "attention";
    const [posts, notices] = await Promise.all([
      db`SELECT p.post_key,p.state,p.attempts,p.updated_at,l.id AS offer,l.title,r.id AS search,r.city FROM telegram_posts p
        LEFT JOIN listings l ON 'offer:' || l.id = substring(p.post_key from '^offer:[0-9]+')
        LEFT JOIN housing_requests r ON 'search:' || r.id = substring(p.post_key from '^search:[0-9]+')
        WHERE (NOT ${attention} OR ${db.unsafe(telegramPostNeedsUs("p"))}) ORDER BY p.updated_at DESC LIMIT 100`,
      db`SELECT n.notice_key,n.outcome,n.created_at,n.user_id,u.name FROM bot_notices n JOIN users u ON u.id=n.user_id ORDER BY n.created_at DESC LIMIT 100`,
    ]);
    body = <><p className="mb-3">What we sent to Telegram and whether it arrived.</p>
      <nav className="my-3 flex gap-4" aria-label="Telegram posts">
        <Link className="v6-link" href="/admin/operations?tab=telegram" aria-current={!attention ? "page" : undefined}>Everything</Link>
        <Link className="v6-link" href="/admin/operations?tab=telegram&status=attention" aria-current={attention ? "page" : undefined}>To check</Link>
      </nav>
      {attention && <p className="mb-3 max-w-prose text-sm">For these posts, Telegram gave no clear answer. Open the group and see whether the post is there. Only homes and searches that are still online are listed. This page doesn’t send anything.</p>}
      <h2 className="v6-h2 mb-2">Posts in the group</h2>
      <Table columns={["Post", "In the group?", "Last change"]} rows={posts.map(row => [
        row.offer ? <Link key="post" className="v6-link" href={operationsUrl("offers", { offer: String(row.offer) })}>{row.title}</Link>
          : row.search ? <Link key="post" className="v6-link" href={operationsUrl("searches", { search: String(row.search) })}>Search in {row.city}</Link>
          : hqPostKeyLabel(row.post_key),
        `${telegramStates[row.state] ?? hqStatusLabel(row.state)}${row.attempts > 1 ? `, after ${row.attempts} tries` : ""}`, dateTime(row.updated_at)])} />
      {!attention && <><h2 className="v6-h2 mb-2 mt-6">Messages to members</h2>
      <Table columns={["Message", "Member", "Did it arrive?", "Sent"]} rows={notices.map(row => [hqNoticeLabel(row.notice_key),
        <Link key="member" className="v6-link" href={memberUrl(row.user_id)}>{row.name ?? "No name"}</Link>, row.outcome === "blocked" ? "No, they haven’t started our bot or blocked it" : row.outcome === "sent" ? "Yes" : "Being sent",dateTime(row.created_at)])} /></>}</>;
  } else if (section === "retention") {
    body = <HqDataRetention />;
  } else {
    const signIns = status === "sign-ins";
    const [audit, failedIdentityCleanup] = await Promise.all([
      // Some actions are written down when they start and again when they are done. Only a start without an end is worth showing.
      db`SELECT a.action,a.target,a.reason,a.created_at,h.email,t.id AS member,t.name AS target_name FROM hq_audit a
        LEFT JOIN hq_accounts h ON h.user_id=a.actor_id
        LEFT JOIN users t ON t.id=a.target AND NOT EXISTS (SELECT 1 FROM hq_accounts x WHERE x.user_id=t.id)
        WHERE (${signIns} OR a.action NOT IN ('sign-in','mfa-sign-in'))
          AND NOT (a.action LIKE '%:requested' AND EXISTS (SELECT 1 FROM hq_audit done WHERE done.id>a.id AND done.target=a.target
            AND done.actor_id=a.actor_id AND done.action=replace(a.action,':requested',':completed') AND done.created_at<a.created_at + interval '1 hour'))
        ORDER BY a.id DESC LIMIT 100`,
      db`SELECT id, attempts, created_at FROM deletion_cleanup
        WHERE bucket = 'id' AND done_at IS NULL AND last_error IS NOT NULL ORDER BY created_at LIMIT 100`,
    ]);
    body = <><dl className="grid gap-4 border-y border-line-strong py-4 text-sm sm:grid-cols-2">
      <div><dt className="font-medium">This is</dt><dd>{process.env.VERCEL_ENV === "production" ? "The live site" : process.env.VERCEL ? "The test site" : "A local test copy"}</dd></div>
      <div><dt className="font-medium">Free launch period</dt><dd>{freePostingText() ?? "Posting needs a membership."}</dd></div>
      <div><dt className="font-medium">Signing in</dt><dd>HQ signs you out after four hours.</dd></div>
      <div><dt className="font-medium">Who can do what</dt><dd>Owners can do everything. Reviewers only see applications and ID checks.</dd></div>
    </dl>
      {failedIdentityCleanup.length > 0 && <section className="mt-5">
        <h2 className="v6-h2">Identity photo deletion needs follow-up</h2>
        <Table columns={["Cleanup ID", "Attempts", "Queued", "Status"]} rows={failedIdentityCleanup.map(row => [
          row.id, row.attempts, date(row.created_at), row.attempts >= 50 ? "Manual follow-up required" : "Queued for retry",
        ])} />
      </section>}
      <h2 className="v6-h2 mt-6">What we did in HQ</h2>
      <p className="my-2 text-sm"><Link className="v6-link" href={operationsUrl("settings", { status: signIns ? undefined : "sign-ins" })}>{signIns ? "Hide sign-ins" : "Show sign-ins too"}</Link></p>
      <Table columns={["When", "Who", "What", "About", "Reason"]} rows={audit.map(row => [
        dateTime(row.created_at),row.email?.replace(/@simbacasa\.com$/, "") ?? "Someone who left",
        hqActionLabel(row.action).replace(/ \(done\)$/, "").replace(/ \(started\)$/, " (not finished)"),
        row.member ? <Link key="member" className="v6-link" href={memberUrl(row.member)}>{row.target_name ?? "No name"}</Link>
          : row.target && /^(offer|search):/.test(row.target) ? hqPostKeyLabel(row.target) : row.target && /^[\w-]{24,}$/.test(row.target) ? "A deleted record" : row.target,
        hqReasonLabel(row.reason),
      ])} /></>;
  }

  return <div className="mx-auto max-w-6xl px-3 py-6 sm:px-5">
    <h1 className="v6-h1 mb-4 text-petrol">{labels[section]}</h1>{body}
  </div>;
}

function Pagination({ page, count, href }: { page: number; count: number; href: (page: number) => string }) {
  if (page === 1 && count <= pageSize) return null;
  return <nav aria-label="Results pages" className="mt-4 flex flex-wrap items-center gap-4 text-sm">
    {page > 1 && <Link className="v6-link" href={href(page - 1)}>Previous page</Link>}
    <span>Page {page}</span>
    {count > pageSize && <Link className="v6-link" href={href(page + 1)}>Next page</Link>}
  </nav>;
}

function PostLinks({ kind, id, member, returnUrl }: { kind: "offer" | "search"; id: number; member: string; returnUrl: string }) {
  return <div className="flex flex-wrap gap-4">
    <Link href={returnUrl} className="v6-link">Back to results</Link>
    <Link href={`/admin?view=reports&${new URLSearchParams({ [kind]: String(id) })}`} className="v6-link">Reports for this post</Link>
    <Link href={`/admin?${new URLSearchParams({ view: "members", member })}#member-detail`} className="v6-link">Open the member</Link>
  </div>;
}

function Filters({ tab, q, status, options }: { tab: string; q?: string; status?: string; options: string[] }) {
  return <form className="mb-4 flex flex-wrap items-end gap-2">
    <input type="hidden" name="tab" value={tab} />
    <label className="grow"><span className="label">Search</span><input name="q" defaultValue={q} maxLength={100} className="field" /></label>
    <label><span className="label">Status</span><select name="status" defaultValue={status ?? ""} className="field"><option value="">All statuses</option>
      {options.map(option => <option key={option} value={option}>{hqStatusLabel(option)}</option>)}
    </select></label>
    <button className="btn btn-secondary">Filter</button>
  </form>;
}

function Table({ columns, rows }: { columns: string[]; rows: React.ReactNode[][] }) {
  if (!rows.length) return <p className="my-4 text-ink-muted">No records match this view.</p>;
  return <div className="overflow-x-auto border border-petrol bg-paper">
    <table className="w-full text-left text-sm max-sm:block">
      <thead className="bg-petrol text-background max-sm:sr-only"><tr>{columns.map(column => <th key={column} scope="col" className="whitespace-nowrap px-3 py-2">{column}</th>)}</tr></thead>
      <tbody className="max-sm:block">{rows.map((row, i) => <tr key={i} className="border-t border-line max-sm:block max-sm:py-2">{row.map((cell, j) => <td key={j} className="px-3 py-2 align-top max-sm:block max-sm:py-1 max-sm:[overflow-wrap:anywhere]">
        <span aria-hidden="true" className="block text-xs text-ink-muted sm:hidden">{columns[j]}</span>{cell}</td>)}</tr>)}</tbody>
    </table>
  </div>;
}


async function ListingModeration({ kind, id, hidden, canWrite }: { kind: "offer" | "search"; id: number; hidden: boolean; canWrite: boolean }) {
  const events = await postModerationHistory(kind, id);
  return <section className="space-y-3">
    {canWrite && <HqActions target={{ listingId: id, postKind: kind }} choices={[
      { action: hidden ? "unhide" : "hide", label: hidden ? "Restore listing" : "Hide listing", danger: !hidden },
    ]} />}
    <details>
      <summary className="v6-link cursor-pointer">View moderation history</summary>
      {events.length ? <ul className="mt-2 space-y-3 text-sm">
        {events.map(event => <li key={event.id} className="border-t border-line pt-2">
          <p>{event.action === "listing-hide" ? "Hidden" : "Restored"} · {new Date(event.created_at).toLocaleString("en-GB", { timeZone: "Europe/Berlin" })} · {event.actor_id}</p>
          {event.details && <><p>{event.details.from} → {event.details.to} · {isHidingReason(event.details.reason) ? hidingReasons[event.details.reason] : event.details.reason}</p>
            {event.details.notes && <p className="whitespace-pre-wrap break-words">{event.details.notes}</p>}</>}
        </li>)}
      </ul> : <p className="mt-2 text-sm">No moderation actions recorded.</p>}
    </details>
  </section>;
}
