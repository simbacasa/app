import { swapOnlyCopy } from "@/lib/accommodation-cost";
import Link from "next/link";
import { getSql } from "@/db";
import { hqPageAdmin, hqCanReadConcerns, hqCanWrite } from "@/lib/hq-session";
import { formatDay, formatRange, todayInBerlin } from "@/lib/dates";
import { datesToAgreeCopy, formatOpenEnded } from "@/lib/open-ended-availability";
import { hqActionLabel, hqNoticeLabel, hqPostKeyLabel, hqReasonLabel, hqStatusLabel } from "@/lib/hq-labels";
import { freePostingText } from "@/lib/launch-copy";
import { postModerationHistory } from "@/lib/post-moderation";
import { hidingReasons, isHidingReason } from "@/lib/post-moderation-policy";
import { claimsForTeam, formatClaimPeriods } from "@/lib/stay-claims";
import { checkTelegramPost } from "./actions";
import { HqActions } from "@/components/admin-actions";
import { HqStayReviews } from "@/components/hq-stay-reviews";
import { telegramPostNeedsUs } from "@/lib/hq-work";
import type { PostCheckResult } from "@/lib/telegram-post-check";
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

const postCheckResults: Record<PostCheckResult, string> = {
  "in-group": "Done. The post is in the group and off the list.",
  posted: "Done. The post is in the group now.",
  "taken-down": "This home or search can’t be shown right now, so nothing was posted. It’s off the list.",
  "wrong-link": "That link doesn’t lead to a message in our group. Copy it from the post itself and try again.",
  "other-post": "That link belongs to another home or search. Copy it from the right post and try again.",
  changed: "Nothing to do. This post was sorted out in the meantime.",
  "no-answer": "Telegram didn’t confirm it. Look in the group again before you try once more.",
  unavailable: "Telegram isn’t connected here, so nothing changed.",
};

/** What we found in the group. The link lets us edit the post later or take it down. */
function PostCheck({ post }: { post: string }) {
  return <div className="mt-2 max-w-sm space-y-3">
    <form action={checkTelegramPost}>
      <input type="hidden" name="post" value={post} />
      <label className="block">Link to the post<input name="link" required maxLength={200} placeholder="https://t.me/c/…" className="field" /></label>
      <p className="my-1 text-xs text-ink-muted">In Telegram, right-click the post or hold it, then copy its link.</p>
      <button className="btn btn-secondary">It’s there</button>
    </form>
    <form action={checkTelegramPost}>
      <input type="hidden" name="post" value={post} />
      <button className="btn btn-secondary">It’s not there, post it now</button>
    </form>
  </div>;
}

/** Only worth a line when something is off. */
function TelegramState({ state }: { state: string | null }) {
  return (state === "failed" || state === "unknown") && <div>{state === "failed" ? "Not in the Telegram group" : "Telegram post not confirmed"}</div>;
}

export default async function HqOperationsPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; status?: string; offer?: string; search?: string; page?: string; arrangement?: string; result?: string }> }) {
  const admin = await hqPageAdmin(true);
  const { tab, q, status, offer, search, arrangement, result, page: pageParam } = await searchParams;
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
      WITH matching AS (SELECT l.id, l.title, l.city, l.neighbourhood, l.currency, l.swap_only, l.price_night_cents, l.price_week_cents,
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
          .filter(([amount]) => amount != null).map(([amount, unit]) => `${money(Number(amount), row.currency)} / ${unit}`).join(" · ") || (row.swap_only && swapOnlyCopy.en)}
          <div>{[...row.starts.map((start: number, i: number) => formatRange(start, row.ends[i])),
            ...(row.open_ended_start_day === null ? [] : [row.swap_only ? datesToAgreeCopy.en : formatOpenEnded(row.open_ended_start_day, row.min_nights)])].join(" · ") || "No dates"}</div></div>,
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
    body = <HqStayReviews canWrite={hqCanWrite(admin)} canReadConcerns={hqCanReadConcerns(admin)} view={status} q={q} arrangement={arrangement} page={page} />;
  } else if (section === "telegram") {
    const attention = status === "attention";
    const [posts, notices] = await Promise.all([
      db`SELECT p.post_key,p.state,p.attempts,p.updated_at,l.id AS offer,l.title,r.id AS search,r.city,${db.unsafe(telegramPostNeedsUs("p"))} AS needs_us FROM telegram_posts p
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
      {attention && <p className="mb-3 max-w-prose text-sm">For these posts, Telegram gave no clear answer or refused them. Open the group and see whether the post is there. Only homes and searches that are still online are listed.</p>}
      {result && Object.hasOwn(postCheckResults, result) && <p role="status" className="mb-3 max-w-prose border-y border-line-strong py-3 font-medium">{postCheckResults[result as PostCheckResult]}</p>}
      <h2 className="v6-h2 mb-2">Posts in the group</h2>
      <Table columns={["Post", "In the group?", "Last change"]} rows={posts.map(row => [
        row.offer ? <Link key="post" className="v6-link" href={operationsUrl("offers", { offer: String(row.offer) })}>{row.title}</Link>
          : row.search ? <Link key="post" className="v6-link" href={operationsUrl("searches", { search: String(row.search) })}>Search in {row.city}</Link>
          : hqPostKeyLabel(row.post_key),
        <div key="state">{telegramStates[row.state] ?? hqStatusLabel(row.state)}{row.attempts > 1 ? `, after ${row.attempts} tries` : ""}
          {row.needs_us && (row.offer || row.search) && hqCanWrite(admin) && <PostCheck post={row.post_key} />}</div>, dateTime(row.updated_at)])} />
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
