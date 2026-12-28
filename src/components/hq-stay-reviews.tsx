import Link from "next/link";
import { z } from "zod";
import { getSql } from "@/db";
import { againLabel } from "@/components/experience-breakdown";
import { formatDay, formatRange, todayInBerlin } from "@/lib/dates";
import { experienceAnswerLabels, experienceQuestions } from "@/lib/experience-questions";
import { disputedStayCount, openDisagreement, reviewWindowDays, unseenNoCount, type ExperienceReview } from "@/lib/home-sharing-experiences";
import { hqActionLabel } from "@/lib/hq-labels";

const pageSize = 50;
const views = { "": "Reviews", numbers: "Numbers", history: "What we did" };

const url = (params: Record<string, string | undefined> = {}) => {
  const values = new URLSearchParams({ tab: "experiences" });
  for (const [key, value] of Object.entries(params)) if (value) values.set(key, value);
  return `/admin/operations?${values}`;
};
const day = (value: Date) => new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Berlin" });
const firstName = (name: string | null, fallback: string) => name?.trim().split(/\s+/)[0] || fallback;

type Stay = {
  id: string; title: string; host_id: string; guest_id: string | null; host: string | null; guest: string | null;
  start_day: number | null; end_day: number | null; completed: boolean; denied_by: string[]; all_cancelled: boolean; disagreement: boolean;
};
type Review = {
  id: number; arrangement_id: string; by_host: boolean; answers: ExperienceReview["answers"];
  recommendation: ExperienceReview["recommendation"]; body: string; reply: string | null; author: string | null; subject: string | null; hq_seen_at: Date | null;
  author_visible: boolean; created_at: Date; published_at: Date | null; hidden_at: Date | null;
};
type Loaded = { stay: Stay; reviews: Review[]; concerns: number[] };
type Props = { canWrite: boolean; canReadConcerns: boolean; view?: string; q?: string; arrangement?: string; page: number };

/** What needs the team comes first, every other stay is one line that opens. */
export async function HqStayReviews(props: Props) {
  const view = props.view === "numbers" || props.view === "history" ? props.view : "";
  return <>
    <nav className="mb-6 flex flex-wrap gap-x-6 gap-y-2" aria-label="Stay reviews">
      {Object.entries(views).map(([key, label]) => <Link key={key} href={url({ status: key })} aria-current={key === view ? "page" : undefined}
        className={key === view ? "font-medium text-petrol underline decoration-2 underline-offset-8" : "v6-link"}>{label}</Link>)}
    </nav>
    {view === "numbers" ? <Numbers /> : view === "history" ? <History /> : <Reviews {...props} />}
  </>;
}

async function loadStays(pick: "open" | "rest" | "search" | "one", { q = "", arrangement, offset = 0 }: { q?: string; arrangement?: string; offset?: number }) {
  const db = getSql();
  const today = todayInBerlin();
  const term = `%${q.slice(0, 100)}%`;
  const open = db`(a.disagreement OR EXISTS (SELECT 1 FROM reviews r WHERE r.arrangement_id=a.id AND r.recommendation='no' AND r.hq_seen_at IS NULL))`;
  const listed = db`(a.completed OR EXISTS (SELECT 1 FROM reviews r WHERE r.arrangement_id=a.id))`;
  return db<Stay[]>`
    WITH grouped AS (
      SELECT s.arrangement_id AS id, max(s.listing_title) AS title, max(s.host_id) AS host_id, max(s.guest_id) AS guest_id, max(h.name) AS host, max(g.name) AS guest,
        min(s.starts_on) FILTER (WHERE s.cancelled_at IS NULL) AS start_day,
        max(s.ends_on) FILTER (WHERE s.cancelled_at IS NULL) AS end_day,
        count(*) FILTER (WHERE s.cancelled_at IS NULL) > 0
          AND count(*) FILTER (WHERE s.cancelled_at IS NULL AND s.ends_on IS NULL) = 0
          AND coalesce(max(s.ends_on) FILTER (WHERE s.cancelled_at IS NULL) <= ${today}, false) AS completed,
        bool_and(s.cancelled_at IS NOT NULL) AS all_cancelled,
        bool_or(${openDisagreement(db)}) AS disagreement,
        array_remove(ARRAY[
          CASE WHEN bool_or(s.denied AND s.cancelled_at IS NULL AND s.host_denied_at IS NOT NULL) THEN 'host' END,
          CASE WHEN bool_or(s.denied AND s.cancelled_at IS NULL AND s.guest_denied_at IS NOT NULL) THEN 'guest' END], NULL) AS denied_by
      FROM stays s JOIN users h ON h.id=s.host_id LEFT JOIN users g ON g.id=s.guest_id
      WHERE s.arrangement_id IS NOT NULL ${pick === "one" ? db`AND s.arrangement_id=${arrangement!}` : db``}
      GROUP BY s.arrangement_id
    )
    SELECT * FROM grouped a WHERE ${pick === "open" ? open : listed}
      ${pick === "rest" ? db`AND NOT ${open}` : db``}
      ${pick === "search" ? db`AND (a.title ILIKE ${term} OR a.host ILIKE ${term} OR a.guest ILIKE ${term})` : db``}
    ORDER BY a.end_day DESC NULLS LAST, a.id LIMIT ${pageSize + 1} OFFSET ${offset}
  `;
}

async function withReviews(stays: Stay[], canReadConcerns: boolean): Promise<Loaded[]> {
  if (!stays.length) return [];
  const db = getSql();
  const ids = stays.map(stay => stay.id);
  const [reviews, concerns] = await Promise.all([
    db<Review[]>`
      SELECT r.id,r.arrangement_id,coalesce(r.kept_by_host,r.author_id=s.host_id) AS by_host,r.answers,r.recommendation,r.body,r.reply,r.hq_seen_at,
        coalesce(u.name,'Former member') AS author,about.name AS subject,r.author_id IS NULL OR (u.member_status='member' AND NOT u.is_banned) AS author_visible,
        r.created_at,r.published_at,r.hidden_at
      FROM reviews r JOIN stays s ON s.id=r.stay_id LEFT JOIN users u ON u.id=r.author_id JOIN users about ON about.id=r.subject_id
      WHERE r.arrangement_id IN ${db(ids)} ORDER BY r.created_at,r.id
    `,
    canReadConcerns ? db<{ id: number; arrangement_id: string }[]>`
      SELECT f.id,s.arrangement_id FROM stay_feedback f JOIN stays s ON s.id=f.stay_id
      WHERE s.arrangement_id IN ${db(ids)} AND (f.concern_only OR f.flag_open) ORDER BY f.created_at DESC
    ` : [],
  ]);
  return stays.map(stay => ({
    stay,
    reviews: reviews.filter(row => row.arrangement_id === stay.id),
    concerns: concerns.filter(row => row.arrangement_id === stay.id).map(row => row.id),
  }));
}

async function Reviews({ canWrite, canReadConcerns, q, arrangement, page }: Props) {
  if (arrangement !== undefined) {
    const id = z.uuid().safeParse(arrangement);
    const [found] = await withReviews(id.success ? await loadStays("one", { arrangement: id.data }) : [], canReadConcerns);
    return <>
      <Link className="v6-link" href={url()}>All stay reviews</Link>
      {found ? <article className="mt-4 border-y border-line-strong py-6">
        <h2 className="v6-h2 mb-1 text-petrol">{headline(found.stay)}</h2>
        <StayDetails {...found} canWrite={canWrite} />
      </article> : <p className="my-4 text-ink-muted">We can’t find reviews for this stay.</p>}
    </>;
  }
  const search = (q ?? "").trim();
  const offset = (page - 1) * pageSize;
  const [openRows, rows, disputed, no] = await Promise.all([
    search ? [] : loadStays("open", {}),
    loadStays(search ? "search" : "rest", { q: search, offset }),
    disputedStayCount(),
    unseenNoCount(),
  ]);
  const [open, stays] = await Promise.all([withReviews(openRows.slice(0, pageSize), canReadConcerns), withReviews(rows.slice(0, pageSize), canReadConcerns)]);
  return <>
    {!search && page === 1 && <section className="mb-10" aria-labelledby="to-look-at">
      <h2 id="to-look-at" className="v6-h2 flex items-center gap-3">To look at
        {open.length > 0 && <span className="bg-gold px-1.5 font-retro text-lg leading-tight text-petrol-deep">{disputed + no}</span>}</h2>
      {open.length === 0 ? <p className="mt-2 text-ink-muted">Nothing right now.</p>
        : <div className="mt-3 divide-y divide-line-strong border-y border-line-strong">{open.map(item => <article key={item.stay.id} className="py-6">
          <h3 className="v6-h3 mb-1 text-petrol">{headline(item.stay)}</h3>
          <StayDetails {...item} canWrite={canWrite} />
        </article>)}</div>}
    </section>}
    <section aria-labelledby="all-stays">
      <h2 id="all-stays" className="v6-h2">{search ? "Found" : open.length ? "All other stays" : "All stays"}</h2>
      <form className="my-3 flex flex-wrap items-end gap-2">
        <input type="hidden" name="tab" value="experiences" />
        <label className="grow sm:max-w-sm"><span className="label">Member or home</span><input name="q" defaultValue={search} maxLength={100} className="field" /></label>
        <button className="btn btn-secondary">Search</button>
        {search && <Link className="v6-link py-2" href={url()}>Show all</Link>}
      </form>
      {stays.length === 0 ? <p className="my-4 text-ink-muted">{search ? "No stays match." : "No other stays yet."}</p>
        : <div className="divide-y divide-line-strong border-y border-line-strong">{stays.map(item => <details key={item.stay.id} className="group py-4">
          <summary className="grid cursor-pointer list-none gap-x-8 gap-y-1 text-sm sm:grid-cols-[1fr_1fr_auto] [&::-webkit-details-marker]:hidden">
            <span><span className="block font-display text-lg leading-snug text-petrol">{headline(item.stay)}</span>
              <span className="text-ink-muted">{item.stay.title} · {dates(item.stay)}</span></span>
            <span>{item.reviews.length === 0 ? <span className="text-ink-muted">No reviews</span>
              : item.reviews.map(row => <span key={row.id} className="block">{firstName(row.author, "Member")}: {answer(row).replace(/^W|^M/, letter => letter.toLowerCase())}{row.hidden_at && " (hidden)"}</span>)}</span>
            <span className="v6-link justify-self-start"><span className="group-open:hidden">Open</span><span className="hidden group-open:inline">Close</span></span>
          </summary>
          <div className="pt-5"><StayDetails {...item} listed canWrite={canWrite} /></div>
        </details>)}</div>}
      {(page > 1 || rows.length > pageSize) && <nav aria-label="Results pages" className="mt-4 flex flex-wrap items-center gap-4 text-sm">
        {page > 1 && <Link className="v6-link" href={url({ q: search, page: String(page - 1) })}>Previous page</Link>}
        <span>Page {page}</span>
        {rows.length > pageSize && <Link className="v6-link" href={url({ q: search, page: String(page + 1) })}>Next page</Link>}
      </nav>}
    </section>
  </>;
}

function headline(stay: Stay) {
  const host = firstName(stay.host, "a host"), guest = firstName(stay.guest, "A guest");
  if (stay.all_cancelled) return `${guest} and ${host} · Cancelled`;
  return stay.denied_by.length ? `Did ${guest} stay with ${host}?` : `${guest} stayed with ${host}`;
}
const dates = (stay: Stay) => stay.start_day !== null && stay.end_day !== null ? formatRange(stay.start_day, stay.end_day) : "No dates";
const answer = (row: Review) => againLabel(row.recommendation, firstName(row.subject, "this member"), row.by_host ? "guest" : "host");

const needsLook = (row: Review) => row.recommendation === "no" && !row.hq_seen_at;

function StayDetails({ stay, reviews, concerns, canWrite, listed = false }: Loaded & { canWrite: boolean; listed?: boolean }) {
  const deadline = stay.completed && stay.end_day !== null ? stay.end_day + reviewWindowDays : null;
  const over = deadline !== null && todayInBerlin() >= deadline;
  const denied = stay.denied_by.length > 0;
  const people = [
    { byHost: true, id: stay.host_id, name: firstName(stay.host, "Host"), role: "Host" },
    { byHost: false, id: stay.guest_id, name: firstName(stay.guest, "Guest"), role: "Guest" },
  ];
  const leftOut = denied && !stay.disagreement && reviews.length > 0;
  const deniers = people.filter(person => stay.denied_by.includes(person.role.toLowerCase())).map(person => person.name);
  return <div className="space-y-5 text-sm">
    {!listed && <p className="text-ink-muted">{stay.title} · {dates(stay)}</p>}
    {reviews.filter(needsLook).map(row => <p key={row.id} className="font-medium">{firstName(row.author, "Member")} answered “No”. Read it and tick it off. Hide it only if it breaks our rules.</p>)}
    {denied && <div className="space-y-3">
      <p className="max-w-prose font-medium">{deniers.join(" and ")} {deniers.length === 1 ? "says" : "say"} this stay never took place. {leftOut ? "We left it out, so it doesn’t count and its reviews aren’t shown." : "It doesn’t count and its reviews aren’t shown."}</p>
      {canWrite && <form method="post" action="/api/admin/experiences" className="max-w-prose">
        <input type="hidden" name="arrangement" value={stay.id} />
        <label className="block">What did you find out?<input name="reason" className="field" maxLength={500} required /></label>
        <div className="mt-2 flex flex-wrap gap-2">
          <button name="action" value="stay-counts" className="btn btn-primary">It took place, show the reviews</button>
          {stay.disagreement && <button name="action" value="stay-not-counted" className="btn btn-secondary">It didn’t, leave it out</button>}
        </div>
      </form>}
    </div>}
    {concerns.map(id => <Link key={id} href={`/admin?view=reports&supportTab=stays#feedback-${id}`} className="v6-link block">Read the private concern about this stay</Link>)}
    <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2">{people.map(person => <section key={person.role} className="space-y-3">
      <h4 className="v6-h3">{person.id ? <Link className="hover:underline" href={`/admin?${new URLSearchParams({ view: "members", member: person.id })}#member-detail`}>{person.name}</Link> : person.name} <span className="font-sans text-sm text-ink-muted">{person.role}</span></h4>
      {!reviews.some(row => row.by_host === person.byHost) && <p className="text-ink-muted">{deadline === null || over ? "Wrote no review." : `Hasn’t written yet. Can do so until ${formatDay(deadline)}.`}</p>}
      {reviews.filter(row => row.by_host === person.byHost).map(row => {
        const state = row.hidden_at ? "Hidden by us" : !row.author_visible ? "Not shown, the writer’s account isn’t active" : denied ? "Not shown"
          : stay.completed && row.published_at ? `Public since ${day(row.published_at)}` : over ? `Public since ${formatDay(deadline!)}`
          : deadline !== null ? `Not public yet. Appears when both have written or on ${formatDay(deadline)}` : "Not public, the stay isn’t over";
        return <div key={row.id} className="space-y-4">
          <div className="space-y-2">
            <p className="text-ink-muted">{state}</p>
            <p className="font-medium">{answer(row)}</p>
            {row.body && <p className="whitespace-pre-wrap break-words font-display text-base leading-relaxed">{row.body}</p>}
            {row.reply && <p className="whitespace-pre-wrap break-words"><span className="font-medium">{firstName(row.subject, "Member")} replied:</span> {row.reply}</p>}
          </div>
          {row.answers.some(Boolean) && <div>
            <p className="font-medium text-petrol">Only our team sees this</p>
            <dl className="text-ink-muted">{experienceQuestions[row.by_host ? "host" : "guest"].map((question, index) => {
              const given = row.answers[index];
              return given && <div key={question}><dt className="inline">{question}</dt> <dd className="inline font-medium text-ink">{experienceAnswerLabels[given]}</dd></div>;
            })}</dl>
          </div>}
          {canWrite && <div className="flex flex-wrap items-start gap-x-5 gap-y-3">
            {needsLook(row) && <form method="post" action="/api/admin/experiences">
              <input type="hidden" name="id" value={row.id} />
              <button name="action" value="seen" className="btn btn-primary">I’ve looked at this</button>
            </form>}
            <ReasonForm id={row.id} action={row.hidden_at ? "restore" : "hide"} label={row.hidden_at ? "Show review again" : "Hide review"} />
            {row.reply && <ReasonForm id={row.id} action="remove-reply" label="Remove reply" />}
          </div>}
        </div>;
      })}
    </section>)}</div>
  </div>;
}

function ReasonForm({ id, action, label }: { id: number; action: string; label: string }) {
  return <details className="open:w-full">
    <summary className="v6-link cursor-pointer list-none py-2 [&::-webkit-details-marker]:hidden">{label}</summary>
    <form method="post" action="/api/admin/experiences">
      <input type="hidden" name="id" value={id} />
      <label className="block">Reason<input name="reason" className="field" maxLength={500} required /></label>
      <button name="action" value={action} className="btn btn-secondary mt-2">{label}</button>
    </form>
  </details>;
}

async function Numbers() {
  const rows = await getSql()`
    WITH eligible AS (
      SELECT arrangement_id,max(host_id) AS host_id,max(guest_id) AS guest_id
      FROM stays WHERE arrangement_id IS NOT NULL AND cancelled_at IS NULL AND NOT denied AND guest_id IS NOT NULL
      GROUP BY arrangement_id HAVING count(ends_on)=count(*) AND max(ends_on)<=${todayInBerlin()}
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
  `;
  if (!rows.length) return <p className="text-ink-muted">No finished stays yet.</p>;
  const host = rows.find(row => row.role === "host"), guest = rows.find(row => row.role === "guest");
  const share = (row: typeof host, part: string, whole: string) => !row?.[whole] ? "No answers yet" : `${row[part]} of ${row[whole]} (${Math.round(100 * row[part] / row[whole])}%)`;
  const lines = [
    ["Wrote a review", share(host, "submitted", "eligible"), share(guest, "submitted", "eligible")],
    ["Would share a home with them again", share(host, "again", "submitted"), share(guest, "again", "submitted")],
    ["Communication wasn’t always easy", share(host, "communication", "communication_answers"), share(guest, "communication", "communication_answers")],
    ["Home wasn’t fully looked after", share(host, "care", "care_answers"), "Only hosts are asked"],
    ["Arrangements weren’t fully fair", "Only guests are asked", share(guest, "fairness", "fairness_answers")],
  ];
  return <section className="max-w-3xl" aria-labelledby="numbers">
    <h2 id="numbers" className="v6-h2">How finished stays went</h2>
    <table className="mt-3 w-full border-y border-line-strong text-left text-sm">
      <thead><tr><td /><th scope="col" className="py-3 pr-4 font-medium">Hosts</th><th scope="col" className="py-3 font-medium">Guests</th></tr></thead>
      <tbody>{lines.map(([label, ...cells]) => <tr key={label} className="border-t border-line-strong"><th scope="row" className="py-3 pr-4 font-normal">{label}</th>
        {cells.map((cell, index) => <td key={index} className={`py-3 pr-4 tabular-nums ${/^\d/.test(cell) ? "font-medium" : "text-ink-muted"}`}>{cell}</td>)}</tr>)}</tbody>
    </table>
  </section>;
}

async function History() {
  const rows = await getSql()<{ id: string; action: string; reason: string | null; created_at: Date; email: string | null; arrangement: string | null; host: string | null; guest: string | null }[]>`
    SELECT a.id::text AS id,a.action,a.reason,a.created_at,q.email,s.arrangement_id AS arrangement,h.name AS host,g.name AS guest
    FROM (SELECT * FROM hq_audit
      WHERE action IN ('experience-hide','experience-restore','experience-remove-reply','experience-seen','stay-counts','stay-not-counted') ORDER BY id DESC LIMIT 100) a
    LEFT JOIN hq_accounts q ON q.user_id=a.actor_id
    LEFT JOIN reviews r ON a.action LIKE 'experience-%' AND r.id::text=a.target
    LEFT JOIN LATERAL (SELECT arrangement_id,host_id,guest_id FROM stays
      WHERE arrangement_id::text=coalesce(r.arrangement_id::text,a.target) LIMIT 1) s ON true
    LEFT JOIN users h ON h.id=s.host_id LEFT JOIN users g ON g.id=s.guest_id
    ORDER BY a.id DESC
  `;
  if (!rows.length) return <p className="text-ink-muted">Nothing yet.</p>;
  return <section aria-labelledby="history">
    <h2 id="history" className="v6-h2">What we did</h2>
    <ul className="mt-3 divide-y divide-line-strong border-y border-line-strong text-sm">{rows.map(row => <li key={row.id} className="py-3">
      <p><span className="font-medium">{hqActionLabel(row.action)}</span> · {row.arrangement
        ? <Link className="v6-link" href={url({ arrangement: row.arrangement })}>{firstName(row.guest, "Guest")} and {firstName(row.host, "host")}</Link> : "Review no longer exists"}</p>
      {row.reason && <p className="break-words">{row.reason}</p>}
      <p className="text-ink-muted">{day(row.created_at)} · {row.email ?? "Former team member"}</p>
    </li>)}</ul>
  </section>;
}
