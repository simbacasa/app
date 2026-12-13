import { hqPageAdmin, hqCanWrite } from "@/lib/hq-session";
import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq, ilike, or } from "drizzle-orm";
import { getDb } from "@/db";
import { housingRequests, listingPublicationEntitlements, listings, membershipBilling, membershipBillingEvents, users } from "@/db/schema";
import { membershipHistory } from "@/lib/membership-renewal";
import { billingDate, contribution } from "@/lib/membership-contract";
import { MembershipAdminException } from "@/components/membership-admin-exception";

export const dynamic = "force-dynamic";
export const metadata = { title: "Membership admin · SimbaCasa", robots: { index: false } };

export default async function MembershipAdminPage({ searchParams }: { searchParams: Promise<{ member?: string; q?: string }> }) {
  const admin = await hqPageAdmin(true);
  const { member, q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const db = getDb();
  const people = await db.select({
    id: users.id, name: users.name, approval: users.memberStatus, idCheck: users.idCheckStatus,
    billing: membershipBilling.status, amount: membershipBilling.contributionCents,
    interval: membershipBilling.billingInterval, start: membershipBilling.startsAt, cancel: membershipBilling.cancelAt,
    renewal: membershipBilling.renewalAt, grace: membershipBilling.graceUntil, failedInvoice: membershipBilling.failedInvoiceId,
  }).from(users).leftJoin(membershipBilling, eq(membershipBilling.userId, users.id))
    .where(query ? or(eq(users.id, query), ilike(users.name, `%${query}%`)) : undefined)
    .orderBy(desc(users.createdAt)).limit(100);
  const [owner] = typeof member === "string" ? await db.select({ id: users.id, name: users.name }).from(users)
    .where(eq(users.id, member)).limit(1) : [];
  const details = owner ? await Promise.all([
    membershipHistory(owner.id),
    db.select().from(membershipBillingEvents).where(eq(membershipBillingEvents.userId, owner.id)).orderBy(desc(membershipBillingEvents.createdAt)).limit(75),
    db.select({ id: listings.id, title: listings.title, status: listings.status, free: listings.launchEntitled }).from(listings)
      .where(eq(listings.hostId, owner.id)).orderBy(desc(listings.id)).limit(50),
    db.select({ id: housingRequests.id, title: housingRequests.city, status: housingRequests.status, free: housingRequests.launchEntitled })
      .from(housingRequests).where(eq(housingRequests.seekerId, owner.id)).orderBy(desc(housingRequests.id)).limit(50),
    db.select().from(listingPublicationEntitlements).where(eq(listingPublicationEntitlements.userId, owner.id))
      .orderBy(desc(listingPublicationEntitlements.id)).limit(75),
  ]) : null;

  return <div className="mx-auto max-w-4xl px-5 py-8">
    <Link href="/admin" className="v6-link">Back to Admin</Link>
    <h1 className="v6-h1 mt-4">Membership</h1>
    <form className="my-4 flex flex-wrap items-end gap-3">
      <label className="grow"><span className="label">Find by name or account ID</span>
        <input className="field" name="q" defaultValue={query} /></label>
      <button className="btn btn-secondary">Search</button>
    </form>
    {owner && details && <section className="card space-y-4 p-5">
      <h2 className="v6-h2">{owner.name ?? owner.id}</h2>
      <h3 className="font-medium">Payment and publishing history</h3>
      <ul className="text-sm">{details[0].map((row) => <li key={row.id}>
        {row.source} · {row.amountCents === null ? "No payment amount" : contribution(row.amountCents, "en")} · {billingDate(row.startsAt, "en")} to {billingDate(row.endsAt, "en")}
      </li>)}</ul>
      <h3 className="font-medium">Posts and launch protection</h3>
      <ul className="text-sm">{(["offer", "search"] as const).flatMap((kind, index) =>
        (index === 0 ? details[2] : details[3]).map((row) => {
          const publication = details[4].find((item) => item.postId === row.id && item.kind === kind);
          return <li key={`${kind}:${row.id}`}>{kind} #{row.id} · {row.title} · {row.status}
            {row.free ? " · launch-protected" : publication ? ` · ${publication.source}${publication.paymentId ? `, payment #${publication.paymentId}` : ""}` : " · no recorded publication source"}</li>;
        }))}</ul>
      <h3 className="font-medium">Audit history</h3>
      <ul className="space-y-2 text-sm">{details[1].map((entry) => <li key={entry.key} className="break-all">
        {entry.createdAt.toISOString()} · {entry.kind} · {entry.key}
        <details><summary>Details</summary><pre className="whitespace-pre-wrap">{JSON.stringify(entry.details, null, 2)}</pre></details>
      </li>)}</ul>
      {hqCanWrite(admin) && <MembershipAdminException userId={owner.id} grants={details[0].filter((row) => row.source === "admin" && row.endsAt > new Date()).map((row) => row.id)} />}
    </section>}
    <ul className="mt-6 divide-y divide-line border-y border-line">
      {people.map((person) => <li key={person.id} className="py-3">
        <Link href={`/admin/membership?${new URLSearchParams({ member: person.id, ...(query ? { q: query } : {}) })}`} className="v6-link">{person.name ?? person.id}</Link>
        <p className="text-sm">Community {person.approval} · ID {person.idCheck} · Billing {person.billing ?? "no recurring subscription"}</p>
        <p className="text-sm">
          {person.amount !== null && <>{person.interval === "month" ? (person.amount === 500 ? "Happy Roar" : person.amount === 1000 ? "Mighty Roar" : "Roar Your Way") : "Legacy contribution"} · {contribution(person.amount, "en")} / {person.interval ?? "period"} incl. VAT · </>}
          {person.start && <>Started {billingDate(person.start, "en")} · </>}
          {person.cancel && <>Cancellation takes effect {billingDate(person.cancel, "en")} · </>}
          {person.renewal && <>Renewal {billingDate(person.renewal, "en")} · </>}
          {person.grace && <>Grace through {billingDate(person.grace, "en")} · </>}
          {person.failedInvoice && "Failed renewal on file"}
        </p>
      </li>)}
    </ul>
  </div>;
}
