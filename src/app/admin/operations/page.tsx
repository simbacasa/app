import Link from "next/link";
import { getSql } from "@/db";
import { hqPageAdmin, hqCanWrite } from "@/lib/hq-session";
import { formatRange, todayInBerlin } from "@/lib/dates";
import { formatOpenEnded } from "@/lib/open-ended-availability";
import { inFreeLaunch } from "@/lib/community-activation-policy";
import { postModerationHistory } from "@/lib/post-moderation";
import { hidingReasons, isHidingReason } from "@/lib/post-moderation-policy";
import { HqActions } from "@/components/admin-actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Operations · SimbaCasa HQ", robots: { index: false, follow: false } };

const labels = {
  offers: "Home offers",
  searches: "Home searches",
  connections: "Connections",
  experiences: "Home-sharing experiences",
  telegram: "Telegram",
  settings: "Settings",
};

const money = (cents: number, currency = "EUR") => new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(cents / 100);
const date = (value: string | Date | number) => new Date(value).toLocaleDateString("en-GB", { timeZone: "Europe/Berlin" });

export default async function HqOperationsPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; status?: string; offer?: string; search?: string }> }) {
  const admin = await hqPageAdmin(true);
  const { tab, q, status, offer, search } = await searchParams;
  const section = tab && Object.hasOwn(labels, tab) ? tab as keyof typeof labels : "offers";
  const term = `%${(q ?? "").trim().slice(0, 100)}%`;
  const db = getSql();
  const today = todayInBerlin();
  let body;

  if (section === "offers") {
    const offerId = offer && /^\d{1,9}$/.test(offer) ? Number(offer) : null;
    const [selected] = offerId ? await db`
      SELECT title, description, summary, city, neighbourhood, status FROM listings WHERE id=${offerId}
    ` : [];
    const rows = await db`
      SELECT l.id, l.title, l.city, l.neighbourhood, l.currency, l.price_night_cents, l.price_week_cents,
             l.price_month_cents, l.fixed_stay_cents, l.fair_rent_pledged_at, l.created_at, l.availability_confirmed_at,
             l.open_ended_start_day, l.min_nights, l.status AS stored_status, u.name AS host, p.state AS telegram,
             EXISTS (SELECT 1 FROM reports r WHERE r.listing_id=l.id AND r.status='open') AS reported,
             CASE WHEN l.status='published' AND l.open_ended_start_day IS NULL AND NOT EXISTS (
               SELECT 1 FROM availability_blocks a WHERE a.listing_id=l.id AND a.end_day > ${today}
             ) THEN 'expired' ELSE l.status END AS status,
             ARRAY(SELECT a.start_day FROM availability_blocks a WHERE a.listing_id=l.id ORDER BY a.start_day) AS starts,
             ARRAY(SELECT a.end_day FROM availability_blocks a WHERE a.listing_id=l.id ORDER BY a.start_day) AS ends
        FROM listings l JOIN users u ON u.id=l.host_id
        LEFT JOIN telegram_posts p ON p.post_key='offer:' || l.id
       WHERE (l.title ILIKE ${term} OR l.city ILIKE ${term} OR u.name ILIKE ${term})
       ORDER BY l.created_at DESC LIMIT 200
    `;
    const filtered = rows.filter(row => !status || (status === "reported" ? row.reported : status === row.status));
    body = <>{selected && <article className="mb-5 space-y-3 border border-petrol bg-paper p-4">
        <h2 className="v6-h2">{selected.title}</h2>
        <p>{[selected.city, selected.neighbourhood, selected.status].filter(Boolean).join(" · ")}</p>
        <p className="whitespace-pre-wrap">{selected.description ?? selected.summary ?? "No description supplied."}</p>
        <ListingModeration kind="offer" id={offerId!} hidden={selected.status === "hidden"} canWrite={hqCanWrite(admin)} />
        <Link href="/admin/operations?tab=offers" className="v6-link">Close offer detail</Link>
      </article>}
      <Filters tab={section} q={q} status={status} options={["published","paused","expired","taken","hidden","reported"]} />
      <Table columns={["Offer", "Host and location", "Rates and availability", "Status", "Moderation"]} rows={filtered.map(row => [
        <Link key="offer" className="v6-link" href={`/admin/operations?tab=offers&offer=${row.id}`}>{row.title}</Link>,
        [row.host, row.city, row.neighbourhood].filter(Boolean).join(" · "),
        <div key="rates">{[[row.price_night_cents,"night"],[row.price_week_cents,"week"],[row.price_month_cents,"month"],[row.fixed_stay_cents,"stay"]]
          .filter(([amount]) => amount != null).map(([amount, unit]) => `${money(Number(amount), row.currency)} / ${unit}`).join(" · ")}
          <div>{[...row.starts.map((start: number, i: number) => formatRange(start, row.ends[i])),
            ...(row.open_ended_start_day === null ? [] : [formatOpenEnded(row.open_ended_start_day, row.min_nights)])].join(" · ") || "No dates"}</div></div>,
        <div key="status">{row.status} · Telegram: {row.telegram ?? "no record"}<br />{row.fair_rent_pledged_at ? "Fair Rent Pledge recorded" : "No Fair Rent Pledge"}
          <br />Created {date(Number(row.created_at))}<br />{row.availability_confirmed_at ? `Confirmed ${date(row.availability_confirmed_at)}` : "No confirmation recorded"}</div>,
        <Link key="action" href={`/admin/operations?tab=offers&offer=${row.id}`} className="v6-link">Moderate</Link>,
      ])} /></>;
  } else if (section === "searches") {
    const searchId = search && /^\d{1,9}$/.test(search) ? Number(search) : null;
    const [selected] = searchId ? await db`
      SELECT city, areas, note, status FROM housing_requests WHERE id=${searchId}
    ` : [];
    const rows = await db`
      SELECT s.id,s.city,s.areas,s.currency,s.max_budget_cents,s.budget_period,s.guests,s.check_in,s.check_out,s.open_ended_minimum_nights,
             s.requested_periods,s.availability_confirmed_at,u.name,p.state AS telegram,
             CASE WHEN s.status='open' AND s.check_out <= ${today} THEN 'expired' ELSE s.status END AS status
      FROM housing_requests s JOIN users u ON s.seeker_id=u.id
      LEFT JOIN telegram_posts p ON p.post_key='search:' || s.id
      WHERE s.city ILIKE ${term} OR u.name ILIKE ${term} ORDER BY s.created_at DESC LIMIT 200
    `;
    body = <>{selected && <article className="mb-5 space-y-3 border border-petrol bg-paper p-4">
        <h2 className="v6-h2">Home search in {selected.city}</h2>
        <p>{[...selected.areas, selected.status].filter(Boolean).join(" · ")}</p>
        <p className="whitespace-pre-wrap">{selected.note ?? "No description supplied."}</p>
        <ListingModeration kind="search" id={searchId!} hidden={selected.status === "hidden"} canWrite={hqCanWrite(admin)} />
        <Link href="/admin#reports" className="v6-link">Back to reports</Link>
      </article>}
      <Filters tab={section} q={q} status={status} options={["open","paused","found","expired","closed","hidden"]} />
      <Table columns={["Search", "Member", "Dates and budget", "Status"]} rows={rows.filter(row => !status || status === row.status).map(row => [
        <Link key="search" className="v6-link" href={`/admin/operations?tab=searches&search=${row.id}`}>{[`Looking in ${row.city}`, ...row.areas].join(" · ")}</Link>, row.name ?? "No name",
        <div key="dates">{row.check_out === null ? formatOpenEnded(row.check_in, row.open_ended_minimum_nights) : (row.requested_periods ?? [{startDay: row.check_in, endDay: row.check_out}]).map(({startDay, endDay}: {startDay: number; endDay: number}) => formatRange(startDay, endDay)).join(" · ") || "No dates remaining"}<br />
          {row.max_budget_cents == null ? "No budget supplied" : `${money(row.max_budget_cents, row.currency)} / ${row.budget_period ?? "period"}`} · {row.guests} people</div>,
        <div key="status">{row.status} · Telegram: {row.telegram ?? "no record"}<br />{row.availability_confirmed_at ? `Confirmed ${date(row.availability_confirmed_at)}` : "No confirmation recorded"}</div>,
      ])} /></>;
  } else if (section === "connections") {
    const rows = await db`
      WITH confirmed AS (
        SELECT min(s.id) AS id, max(s.listing_title) AS listing_title, min(s.starts_on) AS starts_on,
          max(s.ends_on) AS ends_on, min(s.created_at) AS created_at, max(h.name) AS host, max(g.name) AS guest
        FROM stays s JOIN users h ON h.id=s.host_id JOIN users g ON g.id=s.guest_id
        WHERE s.cancelled_at IS NULL
        GROUP BY coalesce(s.arrangement_id::text, 'historical:' || s.id::text)
      ) SELECT * FROM confirmed ORDER BY created_at DESC
    `;
    const months = new Map<string, number>();
    for (const row of rows) {
      const month = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "Europe/Berlin" }).format(new Date(row.created_at));
      months.set(month, (months.get(month) ?? 0) + 1);
    }
    body = <><h2 className="v6-h2">Successful home connections per month.</h2>
      <p className="my-2 text-sm text-ink-muted">Confirmed arrangements between members. Each new arrangement counts once. Older stay records are counted individually where their relationship is unknown.</p>
      <Table columns={["Month", "Confirmed arrangements"]} rows={[...months]} />
      <h2 className="v6-h2 mt-5">Recent confirmed arrangements</h2>
      <Table columns={["Offer", "Host", "Guest", "Date range", "Recorded"]} rows={rows.slice(0, 100).map(row => [
        row.listing_title,row.host ?? "Host",row.guest ?? "Guest",
        row.starts_on == null || row.ends_on == null ? "No dates recorded" : formatRange(row.starts_on,row.ends_on),date(row.created_at),
      ])} /></>;
  } else if (section === "experiences") {
    const [reviews, metrics, history] = await Promise.all([
      db`
        SELECT r.id,r.arrangement_id,a.name AS author,b.name AS subject,r.answers,r.recommendation,r.body,
          s.host_id=r.author_id AS by_host,s.listing_title,r.hidden_at,
          ARRAY(SELECT f.id FROM stay_feedback f JOIN stays reported ON reported.id=f.stay_id
            WHERE reported.arrangement_id=r.arrangement_id AND (f.concern_only OR f.flag_open)
            ORDER BY f.created_at DESC) AS concern_ids,
          r.published_at IS NOT NULL OR (SELECT max(ends_on)+14<=${today} FROM stays
            WHERE arrangement_id=r.arrangement_id AND cancelled_at IS NULL) AS published
        FROM reviews r JOIN stays s ON s.id=r.stay_id JOIN users a ON a.id=r.author_id JOIN users b ON b.id=r.subject_id
        WHERE r.arrangement_id IS NOT NULL ORDER BY r.created_at DESC LIMIT 100
      `,
      db`
        WITH eligible AS (
          SELECT arrangement_id,max(host_id) AS host_id,max(guest_id) AS guest_id
          FROM stays WHERE arrangement_id IS NOT NULL AND cancelled_at IS NULL AND guest_id IS NOT NULL
          GROUP BY arrangement_id HAVING count(ends_on)=count(*) AND max(ends_on)<=${today}
        ), participants AS (
          SELECT e.arrangement_id,x.role,x.member FROM eligible e
          CROSS JOIN LATERAL (VALUES ('host',e.host_id),('guest',e.guest_id)) AS x(role,member)
        )
        SELECT p.role,count(*)::integer AS eligible,count(r.id)::integer AS submitted,
          count(*) FILTER (WHERE r.recommendation='absolutely')::integer AS again,
          count(*) FILTER (WHERE r.answers->>2 IN ('partly','no'))::integer AS communication,
          count(*) FILTER (WHERE p.role='guest' AND r.answers->>3 IN ('partly','no'))::integer AS fairness,
          count(*) FILTER (WHERE p.role='host' AND (r.answers->>0 IN ('partly','no') OR r.answers->>3 IN ('partly','no')))::integer AS care
        FROM participants p LEFT JOIN reviews r ON r.arrangement_id=p.arrangement_id AND r.author_id=p.member
        GROUP BY p.role
      `,
      db`SELECT actor_id,action,target,reason,created_at FROM hq_audit
         WHERE action IN ('experience-hide','experience-restore') ORDER BY created_at DESC LIMIT 100`,
    ]);
    const proportion = (value: number, total: number) => total ? `${Math.round(100 * value / total)}% (${value}/${total})` : "No responses";
    body = <>
      <h2 className="v6-h2">Community feedback</h2>
      <Table columns={["Role","Participation","Would share again","Communication concerns","Fairness concerns","Care concerns"]}
        rows={metrics.map(row => [row.role,proportion(row.submitted,row.eligible),proportion(row.again,row.submitted),
          proportion(row.communication,row.submitted),row.role === "guest" ? proportion(row.fairness,row.submitted) : "Guest question",
          row.role === "host" ? proportion(row.care,row.submitted) : "Host questions"])} />
      <h2 className="v6-h2 mt-5">Submitted experiences</h2>
      <p className="text-sm text-ink-muted">Keep critical experiences visible unless they breach the House Rules. Confidential stay reports remain in After stays.</p>
      <Table columns={["Arrangement","Feedback","Visibility","Moderation"]} rows={reviews.map(row => [
        <div key="stay">{row.listing_title}<br />{row.author} ({row.by_host ? "host" : "guest"}) to {row.subject}<br />{row.arrangement_id}</div>,
        <div key="review" className="whitespace-pre-wrap break-words">{row.answers.join(" · ")}<br />{row.recommendation}<br />{row.body}</div>,
        <div key="visibility">{row.hidden_at ? "Hidden" : row.published ? "Published" : "Awaiting publication"}
          {row.concern_ids.map((id: number) => <Link key={id} href={`/admin#feedback-${id}`} className="v6-link block">Confidential concern</Link>)}</div>,
        hqCanWrite(admin) ? <form key="moderate" method="post" action="/api/admin/experiences">
          <input type="hidden" name="id" value={row.id} />
          <input type="hidden" name="action" value={row.hidden_at ? "restore" : "hide"} />
          <label className="block text-sm">Reason<input name="reason" className="field" maxLength={500} required /></label>
          <button className="btn btn-secondary mt-2">{row.hidden_at ? "Restore review" : "Hide review"}</button>
        </form> : null,
      ])} />
      <h2 className="v6-h2 mt-5">Moderation history</h2>
      <Table columns={["Review","Action","Staff","Reason","Date"]} rows={history.map(row => [row.target,row.action,row.actor_id,row.reason,date(row.created_at)])} />
    </>;
  } else if (section === "telegram") {
    const [posts, notices] = await Promise.all([
      db`SELECT post_key,state,attempts,updated_at FROM telegram_posts ORDER BY updated_at DESC LIMIT 100`,
      db`SELECT notice_key,outcome,created_at FROM bot_notices ORDER BY created_at DESC LIMIT 100`,
    ]);
    body = <><p className="mb-3">Live Telegram delivery is disabled in this synthetic workspace. Records below show stored outcomes.</p>
      <h2 className="v6-h2">Post distribution</h2>
      <Table columns={["Post", "State", "Attempts", "Updated"]} rows={posts.map(row => [row.post_key,row.state,row.attempts,date(row.updated_at)])} />
      <h2 className="v6-h2 mt-5">Recorded notifications</h2>
      <Table columns={["Notification", "Outcome", "Recorded"]} rows={notices.map(row => [row.notice_key,row.outcome,date(row.created_at)])} />
      <p className="mt-4 text-sm">Unknown delivery outcomes need investigation before a retry. This view does not send messages.</p></>;
  } else {
    const [audit, failedIdentityCleanup] = await Promise.all([
      db`SELECT a.action,a.target,a.reason,a.created_at,h.email FROM hq_audit a LEFT JOIN hq_accounts h ON h.user_id=a.actor_id ORDER BY a.id DESC LIMIT 100`,
      db`SELECT id, attempts, created_at FROM deletion_cleanup
        WHERE bucket = 'id' AND done_at IS NULL AND last_error IS NOT NULL ORDER BY created_at LIMIT 100`,
    ]);
    body = <><dl className="space-y-2 border border-line bg-paper p-4">
      <div><dt className="font-medium">Environment</dt><dd>Synthetic local test. Password-only HQ access is disabled in production.</dd></div>
      <div><dt className="font-medium">Launch posting entitlement</dt><dd>{inFreeLaunch(new Date()) ? "Active" : "Inactive"}</dd></div>
      <div><dt className="font-medium">Sessions</dt><dd>Four-hour expiry. Sign out revokes the current session.</dd></div>
      <div><dt className="font-medium">Team access</dt><dd>Owners manage operations. Reviewers review applications and identity checks.</dd></div>
    </dl>
      {failedIdentityCleanup.length > 0 && <section className="mt-5">
        <h2 className="v6-h2">Identity photo deletion needs follow-up</h2>
        <Table columns={["Cleanup ID", "Attempts", "Queued", "Status"]} rows={failedIdentityCleanup.map(row => [
          row.id, row.attempts, date(row.created_at), row.attempts >= 50 ? "Manual follow-up required" : "Queued for retry",
        ])} />
      </section>}
      <h2 className="v6-h2 mt-5">Audit history</h2>
      <Table columns={["Administrator", "Action", "Record", "Reason", "Recorded"]} rows={audit.map(row => [
        row.email ?? "Former administrator",row.action,row.target ?? "None",row.reason ?? "None",date(row.created_at),
      ])} /></>;
  }

  return <div className="mx-auto max-w-6xl px-3 py-6 sm:px-5">
    <h1 className="v6-h1 mb-4 text-petrol">{labels[section]}</h1>{body}
  </div>;
}

function Filters({ tab, q, status, options }: { tab: string; q?: string; status?: string; options: string[] }) {
  return <form className="mb-4 flex flex-wrap items-end gap-2">
    <input type="hidden" name="tab" value={tab} />
    <label className="grow"><span className="label">Search</span><input name="q" defaultValue={q} maxLength={100} className="field" /></label>
    <label><span className="label">Status</span><select name="status" defaultValue={status ?? ""} className="field"><option value="">All statuses</option>
      {options.map(option => <option key={option} value={option}>{option}</option>)}
    </select></label>
    <button className="btn btn-secondary">Filter</button>
  </form>;
}

function Table({ columns, rows }: { columns: string[]; rows: React.ReactNode[][] }) {
  if (!rows.length) return <p className="my-4 text-ink-muted">No records match this view.</p>;
  return <div className="overflow-x-auto border border-petrol bg-paper">
    <table className="w-full text-left text-sm">
      <thead className="bg-petrol text-background"><tr>{columns.map(column => <th key={column} scope="col" className="whitespace-nowrap px-3 py-2">{column}</th>)}</tr></thead>
      <tbody>{rows.map((row, i) => <tr key={i} className="border-t border-line">{row.map((cell, j) => <td key={j} className="px-3 py-2 align-top">{cell}</td>)}</tr>)}</tbody>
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
          <p>{event.action === "listing-hide" ? "Hidden" : "Restored"} · {event.created_at.toLocaleString("en-GB", { timeZone: "Europe/Berlin" })} · {event.actor_id}</p>
          {event.details && <><p>{event.details.from} → {event.details.to} · {isHidingReason(event.details.reason) ? hidingReasons[event.details.reason] : event.details.reason}</p>
            {event.details.notes && <p className="whitespace-pre-wrap break-words">{event.details.notes}</p>}</>}
        </li>)}
      </ul> : <p className="mt-2 text-sm">No moderation actions recorded.</p>}
    </details>
  </section>;
}
