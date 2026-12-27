import Link from "next/link";
import { desc } from "drizzle-orm";
import { getDb } from "@/db";
import { keptContractEmails } from "@/db/schema";
import { currentHqAdmin, hqCanReadConcerns } from "@/lib/hq-session";
import { concernsToReview, leftoverPhotos, longSuspensions, retentionOverview } from "@/lib/data-retention";
import { photoSweepAllowed, retentionMode } from "@/lib/data-retention-policy";

const date = (value: Date) => value.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Berlin" });
const member = (id: string) => `/admin?${new URLSearchParams({ view: "members", member: id })}#member-detail`;

/** For owners: how long each kind of data is kept and exactly what the daily clean-up would delete today. */
export async function HqDataRetention() {
  const now = new Date();
  const mode = retentionMode();
  const admin = await currentHqAdmin();
  const [rules, suspended, concerns, photos, emails] = await Promise.all([
    retentionOverview(now), longSuspensions(now), admin && hqCanReadConcerns(admin) ? concernsToReview(now) : [],
    leftoverPhotos(now).catch(() => null),
    getDb().select().from(keptContractEmails).orderBy(desc(keptContractEmails.sentAt)).limit(100),
  ]);
  const due = rules.reduce((total, rule) => total + rule.due, 0);
  return <div className="space-y-6">
    <p className="border border-petrol bg-paper p-4" role="status">
      {mode === "delete" ? "Automatic deletion is on. Everything due is deleted once a day and can’t be brought back."
        : mode === "list" ? "Automatic deletion is off. This page only lists what would go. Nothing is deleted."
        : "Automatic deletion is off."}
      {" "}<strong>{due === 0 ? "Nothing is due today." : `${due} ${due === 1 ? "record is" : "records are"} due today.`}</strong>
    </p>

    {suspended.length > 0 && <section aria-labelledby="long-suspensions">
      <h2 id="long-suspensions" className="v6-h2">Suspended for more than three months</h2>
      <p className="text-sm text-ink-muted">Nothing happens by itself. Please let them back in or remove them.</p>
      <ul className="mt-2 divide-y divide-line border border-line bg-paper">{suspended.map(person => <li key={person.id} className="p-3 text-sm">
        <Link className="v6-link" href={member(person.id)}>{person.name}</Link> · since {date(person.since)}</li>)}</ul>
    </section>}

    {concerns.length > 0 && <section aria-labelledby="old-concerns">
      <h2 id="old-concerns" className="v6-h2">Concerns about a stay to look at again</h2>
      <p className="text-sm text-ink-muted">Open for more than three months, or kept for a legal claim until today. Nothing happens by itself. Please close them or set a new review day.</p>
      <ul className="mt-2 divide-y divide-line border border-line bg-paper">{concerns.map(concern => <li key={concern.id} className="p-3 text-sm">
        <Link className="v6-link" href={`/admin?view=reports&supportTab=stays#feedback-${concern.id}`}>Concern #{concern.id}</Link> · {concern.hold ? "review was due on" : "open since"} {date(concern.since)}</li>)}</ul>
    </section>}

    <section aria-labelledby="retention-rules">
      <h2 id="retention-rules" className="v6-h2">What we keep and for how long</h2>
      <div className="mt-2 divide-y divide-line border border-petrol bg-paper">{rules.map(rule => <div key={rule.key} className="p-3 text-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h3 className="font-medium">{rule.title}</h3>
          <p className={rule.due ? "font-medium" : "text-ink-muted"}>{rule.due} due today</p>
        </div>
        <p className="text-ink-muted">{rule.period} · {rule.kept} on record{rule.next && ` · next on ${date(rule.next)}`}</p>
        {rule.records.length > 0 && <details open={rule.records.length <= 10} className="mt-2">
          <summary className="v6-link cursor-pointer">{mode === "delete" ? "Due" : "Would go"}{rule.due > rule.records.length && `, first ${rule.records.length}`}</summary>
          <ul className="mt-1 space-y-1">{rule.records.map(record => <li key={record.id} className="break-words">
            {record.owner ? <Link className="v6-link" href={member(record.owner)}>{record.label}</Link> : record.label} · since {date(record.since)}
          </li>)}</ul>
        </details>}
      </div>)}</div>
    </section>

    <section aria-labelledby="leftover-photos">
      <h2 id="leftover-photos" className="v6-h2">Photos without an account</h2>
      {photos ? <>
        <p className="text-sm">{photos.keys.length} of {photos.stored} uploaded photos belong to accounts that no longer exist. Storage: {photos.bucket}.</p>
        <p className="text-sm text-ink-muted">{photoSweepAllowed() ? "They are deleted with the daily clean-up." : "They stay until deletion is switched on for this storage."}</p>
        {photos.keys.length > 0 && <details className="mt-2 text-sm">
          <summary className="v6-link cursor-pointer">Show the files{photos.keys.length > 200 && ", first 200"}</summary>
          <ul className="mt-1 space-y-1">{photos.keys.slice(0, 200).map(key => <li key={key} className="break-all">{key}</li>)}</ul>
        </details>}
      </> : <p className="text-sm text-ink-muted">The photo storage can’t be checked right now.</p>}
    </section>

    <section aria-labelledby="kept-emails">
      <h2 id="kept-emails" className="v6-h2">Contract emails of deleted accounts</h2>
      <p className="text-sm text-ink-muted">Kept because the law asks for it. Only open one for a tax or legal question.</p>
      {emails.length ? <ul className="mt-2 divide-y divide-line border border-line bg-paper">{emails.map(email => <li key={email.key} className="p-3 text-sm">
        <details><summary className="cursor-pointer break-words">{date(email.sentAt)} · {email.recipient} · {email.subject}</summary>
          <p className="mt-2 whitespace-pre-wrap break-words">{email.body}</p></details></li>)}</ul>
        : <p className="mt-2 text-sm">None so far.</p>}
    </section>
  </div>;
}
