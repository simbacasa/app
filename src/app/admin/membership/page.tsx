import { InvoiceOverview } from "@/components/invoice-overview";
import { invoiceFilters, type InvoiceFilters } from "@/lib/invoice-list";
import { hasDownloadableInvoice } from "@/lib/membership-invoice-records";
import { hqPageAdmin, hqCanWrite, recordHqOutcome, requireHqWrite } from "@/lib/hq-session";
import Link from "next/link";
import { redirect } from "next/navigation";
import { completeMembershipContact } from "@/lib/membership-support";
import { and, asc, desc, eq, ilike, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { housingRequests, listingPublicationEntitlements, listings, membershipBilling, membershipBillingEvents, membershipBillingMail, membershipDeclarations, membershipSupportContacts, users } from "@/db/schema";
import { groupMembershipHistory } from "@/lib/hq-membership-history";
import { membershipHistory } from "@/lib/membership-renewal";
import { billingDate, contribution } from "@/lib/membership-contract";
import { MembershipTabs } from "@/components/hq-membership-tabs";
import { MembershipAdminException } from "@/components/membership-admin-exception";

export const dynamic = "force-dynamic";
export const metadata = { title: "Membership admin · SimbaCasa", robots: { index: false } };

function membershipLine({ billing, amount, interval, start, cancel, renewal }: {
  billing: string | null; amount: number | null; interval: string | null; start: Date | null; cancel: Date | null; renewal: Date | null;
}) {
  if (!billing) return "No paid membership";
  const state = billing === "active" ? "Active" : billing === "canceled" ? "Ended" : billing === "pending" ? "Started paying, not finished" : billing.replaceAll("_", " ");
  return [state, amount !== null && `${contribution(amount, "en")} a ${interval ?? "period"}`, start && `since ${billingDate(start, "en")}`,
    cancel ? `ends ${billingDate(cancel, "en")}` : billing === "active" && renewal && `renews ${billingDate(renewal, "en")}`].filter(Boolean).join(" · ");
}

export default async function MembershipAdminPage({ searchParams }: { searchParams: Promise<{ member?: string; q?: string; tab?: string } & InvoiceFilters> }) {
  const admin = await hqPageAdmin(true);
  const params = await searchParams;
  const { member, q } = params;
  if (params.tab === "invoices") {
    const filters: InvoiceFilters = {};
    for (const key of invoiceFilters) {
      const value = params[key];
      if (typeof value === "string" && value.trim()) filters[key] = value.trim().slice(0, 100);
    }
    return <div className="mx-auto max-w-6xl px-5 py-8">
      <h1 className="v6-h1 text-petrol">Memberships</h1>
      <MembershipTabs current="invoices" />
      <InvoiceOverview filters={filters} canExport={hqCanWrite(admin)} />
    </div>;
  }
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const db = getDb();
  const support = await db.select({ id: users.id, name: users.name, requestedAt: membershipSupportContacts.requestedAt,
    email: sql<string | null>`case when ${users.accountEmailVerifiedAt} is not null then ${users.accountEmail} end`,
    telegramHandle: users.telegramHandle,
  }).from(membershipSupportContacts).innerJoin(users, eq(users.id, membershipSupportContacts.userId))
    .where(isNull(membershipSupportContacts.contactedAt)).orderBy(asc(membershipSupportContacts.requestedAt)).limit(50);

  async function markContacted(form: FormData) {
    "use server";
    const actor = await requireHqWrite(true);
    const id = form.get("member");
    if (typeof id === "string" && await completeMembershipContact(id)) {
      await recordHqOutcome(actor.id, "membership-support-contacted", id);
    }
    redirect("/admin/membership#membership-support-queue");
  }

  const [annual] = await db.select({
    happy: sql<number>`count(*) filter (where kind = 'renewal-consent' and details->>'option' = 'happy')`.mapWith(Number),
    mighty: sql<number>`count(*) filter (where kind = 'renewal-consent' and details->>'option' = 'mighty')`.mapWith(Number),
    custom: sql<number>`count(*) filter (where kind = 'renewal-consent' and details->>'option' = 'custom')`.mapWith(Number),
    firstPayments: sql<number>`count(*) filter (where kind = 'annual-first-payment' and details->>'option' in ('happy', 'mighty', 'custom'))`.mapWith(Number),
    renewals: sql<number>`count(*) filter (where kind = 'annual-renewal')`.mapWith(Number),
    cancellations: sql<number>`count(*) filter (where kind = 'cancel' and details->>'interval' = 'year')`.mapWith(Number),
    average: sql<number | null>`round(avg((details->>'amountCents')::numeric) filter (where kind in ('annual-first-payment', 'annual-renewal')))`,
  }).from(membershipBillingEvents).where(sql`kind in ('renewal-consent', 'annual-first-payment', 'annual-renewal', 'cancel')`);
  const checkouts = annual.happy + annual.mighty + annual.custom;
  const memberBillingFields = {
    id: users.id, name: users.name, approval: users.memberStatus, idCheck: users.idCheckStatus,
    billing: membershipBilling.status, subscription: membershipBilling.subscriptionId, amount: membershipBilling.contributionCents,
    interval: membershipBilling.billingInterval, start: membershipBilling.startsAt, cancel: membershipBilling.cancelAt,
    renewal: membershipBilling.renewalAt, grace: membershipBilling.graceUntil, failedInvoice: membershipBilling.failedInvoiceId,
  };
  const failedOnly = params.tab === "failed";
  // People search everyone. Without a search, the list starts with those who have or had a paid membership.
  const everyone = params.tab === "everyone" || Boolean(query);
  const memberSearch = query ? or(eq(users.id, query), ilike(users.name, `%${query}%`)) : undefined;
  const [owner] = typeof member === "string" ? await db.select(memberBillingFields).from(users)
    .leftJoin(membershipBilling, eq(membershipBilling.userId, users.id))
    .where(eq(users.id, member)).limit(1) : [];
  const people = member ? [] : await db.select(memberBillingFields).from(users)
    .leftJoin(membershipBilling, eq(membershipBilling.userId, users.id))
    .where(and(memberSearch, sql`not exists (select 1 from hq_accounts a where a.user_id = ${users.id})`, failedOnly ? isNotNull(membershipBilling.failedInvoiceId) : everyone ? undefined : isNotNull(membershipBilling.startsAt)))
    .orderBy(desc(users.createdAt)).limit(100);
  const details = owner ? await Promise.all([
    membershipHistory(owner.id),
    db.select().from(membershipBillingEvents).where(eq(membershipBillingEvents.userId, owner.id)).orderBy(desc(membershipBillingEvents.createdAt)).limit(75),
    db.select({ id: listings.id, title: listings.title, status: listings.status, free: listings.launchEntitled }).from(listings)
      .where(eq(listings.hostId, owner.id)).orderBy(desc(listings.id)).limit(50),
    db.select({ id: housingRequests.id, title: housingRequests.city, status: housingRequests.status, free: housingRequests.launchEntitled })
      .from(housingRequests).where(eq(housingRequests.seekerId, owner.id)).orderBy(desc(housingRequests.id)).limit(50),
    db.select().from(listingPublicationEntitlements).where(eq(listingPublicationEntitlements.userId, owner.id))
      .orderBy(desc(listingPublicationEntitlements.id)).limit(75),
    db.select({ key: membershipBillingMail.key, periodAt: membershipBillingMail.periodAt }).from(membershipBillingMail)
      .where(and(eq(membershipBillingMail.userId, owner.id), eq(membershipBillingMail.kind, "contract"), isNotNull(membershipBillingMail.payload)))
      .orderBy(desc(membershipBillingMail.periodAt)),
    db.select({ data: membershipBillingEvents.details }).from(membershipBillingEvents)
      .where(and(eq(membershipBillingEvents.userId, owner.id), eq(membershipBillingEvents.kind, "withdrawal")))
      .orderBy(asc(membershipBillingEvents.createdAt)),
  ]) : null;

  const withdrawals = new Map((details?.[6] ?? []).flatMap(event => {
    const data = event.data as { declarationId?: string; cents?: number; refundId?: string } | null;
    return data?.declarationId ? [[data.declarationId, data] as const] : [];
  }));
  const declarations = owner ? await db.select().from(membershipDeclarations)
    .where(or(eq(membershipDeclarations.accountUserId, owner.id),
      withdrawals.size ? and(isNull(membershipDeclarations.accountUserId), inArray(membershipDeclarations.id, [...withdrawals.keys()])) : undefined))
    .orderBy(desc(membershipDeclarations.submittedAt)) : [];
  const contracts = groupMembershipHistory(details?.[0] ?? [], declarations, details?.[5] ?? []);

  return <div className="mx-auto max-w-4xl px-5 py-8">
    <h1 className="v6-h1 text-petrol">Memberships</h1>
    {member && <Link href="/admin/membership" className="v6-link mt-2 inline-flex min-h-11 items-center">All memberships</Link>}
    {member && !owner && <p className="mt-4">Membership record not found.</p>}
    {!member && <>
      <MembershipTabs current={failedOnly ? "failed" : "members"} />
      {support.length > 0 && <section id="membership-support-queue" className="my-6 scroll-mt-6 border-y border-line-strong py-5" aria-labelledby="membership-support-queue-title">
      <h2 id="membership-support-queue-title" className="v6-h2 text-petrol">Members who want to talk about their membership</h2>
      <p className="mt-2 text-sm">Please write to them privately, and don’t ask for proof by normal email or chat. Then mark them as contacted.</p>
      <ul className="mt-2 divide-y divide-line">
        {support.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
          <div>
            <Link href={`/admin/membership?${new URLSearchParams({ member: item.id })}`} className="v6-link">{item.name ?? item.id}</Link>
            <p>{item.email ?? (item.telegramHandle ? `Telegram · ${item.telegramHandle}` : "Use the member’s existing contact record")} · {billingDate(item.requestedAt, "en")}</p>
          </div>
          {hqCanWrite(admin) && <form action={markContacted}>
            <input type="hidden" name="member" value={item.id} />
            <button type="submit" className="btn btn-secondary">Mark contacted</button>
          </form>}
        </li>)}
      </ul>
    </section>}
    <form className="my-4 flex flex-wrap items-end gap-3">
      {failedOnly && <input type="hidden" name="tab" value="failed" />}
      <label className="grow"><span className="label">Find anyone by name</span>
        <input className="field" name="q" defaultValue={query} /></label>
      <button className="btn btn-secondary">Search</button>
    </form>
    </>}
    {owner && details && <section className="mt-6 space-y-5">
      <h2 className="v6-h2 text-petrol">{owner.name ?? owner.id}</h2>
      <Link className="v6-link" href={`/admin?view=members&member=${encodeURIComponent(owner.id)}#member-detail`}>Open member profile</Link>
      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        <div><dt className="font-medium">Community</dt><dd className="capitalize">{owner.approval}</dd></div>
        <div><dt className="font-medium">Identity verification</dt><dd className="capitalize">{owner.idCheck}</dd></div>
        <div><dt className="font-medium">Paid membership</dt><dd className="capitalize">
          {owner.billing?.replaceAll("_", " ") ?? "No recurring subscription"}
        </dd>{owner.renewal && owner.billing === "active" && !owner.cancel && <dd>Renews {billingDate(owner.renewal, "en")}</dd>}
          {owner.cancel && <dd>Scheduled end {billingDate(owner.cancel, "en")}</dd>}</div>
      </dl>
      <section aria-labelledby="membership-history" className="space-y-2 border-t border-line-strong pt-5">
        <h3 id="membership-history" className="v6-h3 text-petrol">Contract history</h3>
        <Link className="v6-link text-sm" href={`/admin/membership?${new URLSearchParams({ tab: "invoices", member: owner.id })}`}>View all invoices for this member</Link>
        {contracts.length === 0 && <p className="text-sm text-ink-muted">No contract history recorded.</p>}
        {contracts.map(contract => {
          const current = Boolean(owner.subscription && contract.reference === owner.subscription && owner.billing === "active");
          const withdrawn = contract.declarations.some(entry => entry.kind === "withdraw" && entry.effectiveAt);
          const title = current ? "Active membership" : withdrawn ? "Withdrawn contract"
            : contract.payments.some(row => row.source === "admin") ? "Publishing access granted by HQ"
            : contract.reference ? "Membership contract" : "Publishing and payment record";
          return <details key={contract.key} className="border-t border-line py-3">
            <summary className="cursor-pointer font-medium">{title} · {billingDate(contract.startsAt, "en")}</summary>
            {contract.reference && <p className="mt-2 break-all text-xs text-ink-muted">Reference {contract.reference}</p>}
            {contract.confirmations.map(record => <p key={record.key} className="mt-2 text-sm">
              <a className="v6-link" href={`/api/admin/membership/invoices/contract?${new URLSearchParams({ member: owner.id, key: record.key })}`}>
                Download contract confirmation
              </a>
            </p>)}
            {contract.payments.length > 0 && <ul className="mt-2 space-y-2 text-sm">{contract.payments.map(row => <li key={row.id}>
              <p>{row.source === "payment" ? "Payment" : row.source === "admin" ? "HQ grant" : "Voluntary contribution"}
                {row.amountCents !== null && <> · {contribution(row.amountCents, "en")}</>}</p>
              <p>{billingDate(row.startsAt, "en")} to {billingDate(row.endsAt, "en")}</p>
              {hasDownloadableInvoice(row.externalRef) && <p>
                <a className="v6-link" href={`/api/admin/membership/invoices/${row.id}`}>Invoice PDF</a>
                {" · "}<a className="v6-link" href={`/api/admin/membership/invoices/${row.id}?original=1`}>Stripe invoice</a>
              </p>}
            </li>)}</ul>}
            {contract.declarations.length > 0 && <ul className="mt-2 divide-y divide-line border-t border-line text-sm">{contract.declarations.map(entry => {
              const refund = withdrawals.get(entry.id);
              return <li key={entry.id} className="space-y-1 py-2">
                <p className="font-medium">{entry.kind === "withdraw" ? "Withdrawal" : "Cancellation"}</p>
                <p>Received {billingDate(entry.submittedAt, "en")} · {entry.confirmedAt ? "Receipt sent" : "Receipt pending"}</p>
                {entry.reviewedAt && <p>Reviewed {billingDate(entry.reviewedAt, "en")}</p>}
                {entry.effectiveAt && <p>Effective {billingDate(entry.effectiveAt, "en")}</p>}
                {refund?.refundId && <p>Refund confirmed{typeof refund.cents === "number" ? ` · ${contribution(refund.cents, "en")}` : ""}</p>}
                {entry.kind === "withdraw" && (entry.effectiveAt
                  ? <a className="v6-link" href={`/api/admin/membership/invoices/withdrawal?${new URLSearchParams({ member: owner.id, declaration: entry.id })}`}>Download withdrawal declaration</a>
                  : !entry.reviewedAt && <Link className="v6-link" href={`/admin?view=declarations#declaration-${entry.id}`}>Open withdrawal review</Link>)}
              </li>;
            })}</ul>}
          </details>;
        })}
      </section>
      <h3 className="v6-h3 border-t border-line-strong pt-5 text-petrol">Posts and launch protection</h3>
      <ul className="text-sm">{(["offer", "search"] as const).flatMap((kind, index) =>
        (index === 0 ? details[2] : details[3]).map((row) => {
          const publication = details[4].find((item) => item.postId === row.id && item.kind === kind);
          return <li key={`${kind}:${row.id}`}>{kind} #{row.id} · {row.title} · {row.status}
            {row.free ? " · launch-protected" : publication ? ` · ${publication.source}${publication.paymentId ? `, payment #${publication.paymentId}` : ""}` : " · no recorded publication source"}</li>;
        }))}</ul>
      <details className="border-t border-line-strong pt-5"><summary className="cursor-pointer font-medium">Audit history</summary>
      <ul className="space-y-2 text-sm">{details[1].map((entry) => <li key={entry.key} className="break-all">
        {entry.createdAt.toISOString()} · {entry.kind} · {entry.key}
        <details><summary>Details</summary><pre className="whitespace-pre-wrap">{JSON.stringify(entry.details, null, 2)}</pre></details>
      </li>)}</ul></details>
      {hqCanWrite(admin) && <MembershipAdminException userId={owner.id} grants={details[0].filter((row) => row.source === "admin" && row.endsAt > new Date()).map((row) => row.id)} />}
    </section>}
    {!member && <>
    {!failedOnly && !query && <p className="text-sm">{everyone ? "Everyone, newest first." : "Everyone who has or had a paid membership."}{" "}
      <Link className="v6-link" href={everyone ? "/admin/membership" : "/admin/membership?tab=everyone"}>{everyone ? "Only paid memberships" : "Show everyone"}</Link></p>}
    {people.length === 0 && <p className="mt-4 text-ink-muted">{failedOnly ? "No failed payments." : query ? "Nobody matches this search." : "No paid memberships yet."}</p>}
    <ul className={people.length ? "mt-4 divide-y divide-line-strong border-y border-line-strong" : ""}>
      {people.map((person) => <li key={person.id} className="py-3">
        <Link href={`/admin/membership?${new URLSearchParams({ member: person.id, ...(query ? { q: query } : {}) })}`} className="v6-link">{person.name ?? person.id}</Link>
        <p className="text-sm">{membershipLine(person)}</p>
        {person.grace && <p className="text-sm">We try the payment again until {billingDate(person.grace, "en")}.</p>}
        {person.failedInvoice && <p className="text-sm font-medium">The last renewal couldn’t be charged.</p>}
      </li>)}
    </ul>
    <section className="my-6" aria-labelledby="annual-membership-metrics">
      <h2 id="annual-membership-metrics" className="v6-h2 text-petrol">Yearly memberships in numbers</h2>
      <p className="mt-2 text-sm">Recorded checkouts · Happy Roar {annual.happy} · Mighty Roar {annual.mighty} · Supporter Roar {annual.custom}</p>
      <p className="mt-1 text-sm">Paid checkouts {annual.firstPayments} / {checkouts} · Renewals {annual.renewals} · Cancellations {annual.cancellations}
        {annual.average !== null && <> · Average paid contribution {contribution(Number(annual.average), "en")}</>}
      </p>
    </section>
    </>}
  </div>;
}
