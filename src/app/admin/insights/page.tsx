import Link from "next/link";
import { hqPageAdmin } from "@/lib/hq-session";
import { communityInsights, membershipInsights } from "@/lib/hq-insights";
import { hqAnalytics } from "@/lib/hq-ga4";
import { insightsPeriod, type InsightsQuery } from "@/lib/hq-insights-period";

export const dynamic = "force-dynamic";
export const metadata = { title: "Community & Insights · SimbaCasa HQ", robots: { index: false, follow: false } };

const num = new Intl.NumberFormat("en-GB");
const card = "border border-petrol/45 bg-paper p-4";
const cash = (cents: number, currency = "EUR") => new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(cents / 100);
const activityLabels = ["Applications", "Approvals", "Email verified", "Identity verified", "Accounts activated",
  "Offers published", "Searches published", "Confirmed connections"];

function Metric({ label, value, previous }: { label: string; value?: number | null; previous?: number | null }) {
  return <div className={card}>
    <dt className="text-sm">{label}</dt>
    <dd className="mt-1 font-retro text-3xl">{value == null ? "Unavailable" : num.format(value)}</dd>
    {previous != null && <dd className="text-xs text-ink-muted">Previous period {num.format(previous)}</dd>}
  </div>;
}

function Bars({ title, rows }: { title: string; rows: { label: string; count: number }[] }) {
  const max = Math.max(1, ...rows.map(row => row.count));
  return <section className={card}>
    <h3 className="mb-2 font-semibold">{title}</h3>
    {rows.length ? <ul className="space-y-2">{rows.map(row => <li key={row.label} className="text-sm">
      <div className="flex items-start justify-between gap-2"><span className="break-all">{row.label}</span><span>{num.format(row.count)}</span></div>
      <div aria-hidden="true" className="mt-1 h-1.5 bg-petrol/10"><div className="h-full bg-petrol/60" style={{ width: `${100 * row.count / max}%` }} /></div>
    </li>)}</ul> : <p className="text-sm text-ink-muted">No report rows available for this period.</p>}
  </section>;
}

function Trend({ title, rows }: { title: string; rows: { label: string; count: number }[] }) {
  const max = Math.max(1, ...rows.map(row => row.count));
  const points = rows.map((row, i) => `${10 + i * 280 / Math.max(1, rows.length - 1)},${75 - 65 * row.count / max}`).join(" ");
  return <section className={card}>
    <h3 className="font-semibold">{title}</h3>
    {rows.length > 1 ? <svg viewBox="0 0 300 85" className="my-2 max-h-40 w-full text-petrol" aria-hidden="true">
      <path d="M10 75H290" stroke="currentColor" opacity=".25" />
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" />
    </svg> : null}
    {rows.length ? <details className="text-sm"><summary className="cursor-pointer">Daily values</summary>
      <ul className="mt-2 max-h-48 overflow-auto">{rows.map(row => <li key={row.label}>{row.label} · {num.format(row.count)}</li>)}</ul>
    </details> : <p className="text-sm text-ink-muted">No recorded activity for this period.</p>}
  </section>;
}

export default async function InsightsPage({ searchParams }: { searchParams: Promise<InsightsQuery> }) {
  const admin = await hqPageAdmin(false, true);
  const period = insightsPeriod(await searchParams);
  const [data, traffic, finance] = await Promise.all([
    communityInsights(period),
    hqAnalytics({ startDate: period.start, endDate: period.end }, { startDate: period.previous, endDate: period.previousEnd }),
    admin.role === "owner" ? membershipInsights(period) : null,
  ]);
  const totals = (label: string, previous = false) => data.activity.filter(row => row.label === label && (previous ? row.day < period.start : row.day >= period.start))
    .reduce((total, row) => total + Number(row.count), 0);
  const trend = (label: string) => {
    const daily = new Map(data.activity.filter(row => row.label === label).map(row => [row.day, Number(row.count)]));
    const days: { label: string; count: number }[] = [];
    for (let time = Date.parse(period.start); time <= Date.parse(period.end); time += 86_400_000) {
      const day = new Date(time).toISOString().slice(0, 10);
      days.push({ label: day, count: daily.get(day) ?? 0 });
    }
    return days;
  };
  return <main className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-7">
    <header>
      <h1 className="v6-h1">Community &amp; Insights</h1>
      <form className="mt-4 flex flex-wrap items-end gap-3">
        <label><span className="label">Date range</span><select name="period" defaultValue={period.period} className="field">
          <option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="custom">Custom period</option>
        </select></label>
        <label><span className="label">Custom start</span><input name="start" type="date" defaultValue={period.start} className="field" /></label>
        <label><span className="label">Custom end</span><input name="end" type="date" defaultValue={period.end} className="field" /></label>
        <button className="btn btn-secondary">Apply</button>
      </form>
      <p className="mt-2 text-sm text-ink-muted">{period.start} to {period.end} · Berlin calendar dates · Today may be partial</p>
      {period.invalid && <p role="status">Choose valid dates within a 366-day period, ending today or earlier. Showing the last 30 days.</p>}
    </header>

    <section aria-labelledby="outcomes">
      <h2 id="outcomes" className="v6-h2 mb-3">Community outcomes</h2>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="border border-petrol bg-seafoam p-4 sm:col-span-2">
          <dt>Successful home connections · selected period</dt>
          <dd className="font-retro text-5xl">{num.format(totals("Confirmed connections"))}</dd>
          <dd className="text-sm">Previous period {num.format(totals("Confirmed connections", true))} · Confirmed member stays</dd>
        </div>
        <Metric label="New applications · selected period" value={totals("Applications")} previous={totals("Applications", true)} />
        <Metric label="Website active users · selected period" value={traffic.status === "ready" ? traffic.report.totals[0] : null}
          previous={traffic.status === "ready" ? traffic.report.previous[0] : null} />
        <Metric label="Approved members · current" value={data.community.approved} />
        <Metric label="Verified members with access · current" value={data.community.verified} />
        <Metric label="Active home offers · current" value={data.offers} />
        <Metric label="Active home searches · current" value={data.searches} />
        {finance && <Metric label="Active paid subscriptions · current" value={finance.current.monthly + finance.current.annual} />}
      </dl>
    </section>

    <section aria-labelledby="growth">
      <h2 id="growth" className="v6-h2">Community growth and marketplace</h2>
      <p className="mb-3 text-sm text-ink-muted">SimbaCasa database · Milestones count recorded activity on each date. Applicants can reach them in different orders.</p>
      <div className="grid gap-3 md:grid-cols-2">
        <Trend title="Application submissions" rows={trend("Applications")} />
        <Trend title="Confirmed home connections" rows={trend("Confirmed connections")} />
        <Trend title="New offers" rows={trend("Offers published")} />
        <Trend title="New searches" rows={trend("Searches published")} />
        <div className={card}>
          <h3 className="font-semibold">Recorded milestones</h3>
          <table className="mt-2 w-full text-sm"><thead><tr className="text-left"><th scope="col">Milestone</th><th scope="col">Period</th><th scope="col">Previous</th></tr></thead>
            <tbody>{activityLabels.map(label => <tr key={label} className="border-t border-petrol/15">
              <th scope="row" className="py-1 text-left font-normal">{label}</th><td>{totals(label)}</td><td>{totals(label, true)}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <div className={card}>
          <h3 className="font-semibold">Where applications are waiting</h3>
          <dl className="my-2 grid grid-cols-[1fr_auto] gap-1 text-sm">
            <dt>Pending review</dt><dd>{data.community.pending}</dd>
            <dt>Pending with unverified email</dt><dd>{data.community.awaiting_email}</dd>
            <dt>Pending with unverified identity</dt><dd>{data.community.awaiting_identity}</dd>
            <dt>Approved and awaiting activation</dt><dd>{data.community.awaiting_activation}</dd>
          </dl>
          <p className="text-sm">Pending groups can overlap.</p>
          <p className="mt-3 text-sm">{data.connectionTimes.samples >= 3
            ? `Time to connection · Average ${Number(data.connectionTimes.mean).toFixed(1)} days · Median ${Number(data.connectionTimes.median).toFixed(1)} days (${data.connectionTimes.samples} linked offers)`
            : "Time to connection needs at least three confirmed connections linked to an offer."}</p>
          <Link href="/admin#applications" className="v6-link mt-2 inline-block">View applications</Link>
        </div>
      </div>
      <details className={`${card} mt-3 text-sm`}>
        <summary className="cursor-pointer font-semibold">Current listing status details</summary>
        <dl className="mt-2 grid grid-cols-[1fr_auto] gap-1">
          <dt>Offers with a confirmed stay and remaining dates</dt><dd>{data.marketplace.partial_offers}</dd>
          <dt>Partially fulfilled open searches</dt><dd>{data.marketplace.partial_searches}</dd>
          <dt>Published offers with no dates remaining</dt><dd>{data.marketplace.expired_offers}</dd>
          <dt>Expired open searches</dt><dd>{data.marketplace.expired_searches}</dd>
          <dt>Hidden or archived offers</dt><dd>{data.marketplace.hidden_or_archived}</dd>
          <dt>Closed searches</dt><dd>{data.marketplace.closed_searches}</dd>
        </dl>
      </details>
      <div className={`${card} mt-3 overflow-x-auto`}>
        <h3 className="font-semibold">Current supply and demand by city</h3>
        {data.cities.length ? <table className="mt-2 w-full text-sm"><thead className="text-left"><tr><th scope="col">City</th><th scope="col">Offers</th><th scope="col">Searches</th></tr></thead>
          <tbody>{data.cities.map(city => <tr key={JSON.stringify([city.city, city.country])} className="border-t border-petrol/15">
            <th scope="row" className="py-1 text-left font-normal">{city.city}, {city.country}</th><td>{city.offers}</td><td>{city.searches}</td>
          </tr>)}</tbody>
        </table> : <p>No visible offers or searches at present.</p>}
      </div>
    </section>

    <section aria-labelledby="traffic">
      <h2 id="traffic" className="v6-h2">Website traffic</h2>
      <p className="mb-3 text-sm text-ink-muted">Google Analytics 4 · Aggregate activity from visitors who consented. Membership records use a different population.</p>
      {traffic.status === "ready" ? <>
        <p className="mb-2 text-xs">Last successful refresh <time dateTime={traffic.report.refreshedAt}>{new Date(traffic.report.refreshedAt).toLocaleString("en-GB", { timeZone: "Europe/Berlin" })} Berlin time</time></p>
        {traffic.report.limited && <p className="mb-2 text-sm">Google applied reporting thresholds or grouping to some rows.</p>}
        <dl className="mb-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{["Active users", "New users", "Sessions", "Page views"].map((label, index) =>
          <Metric key={label} label={label} value={traffic.report.totals[index]} previous={traffic.report.previous[index]} />)}</dl>
        <div className="grid gap-3 md:grid-cols-2">
          <Trend title="Daily active users" rows={traffic.report.traffic} />
          <Bars title="New and returning users" rows={traffic.report.returning} />
          <Bars title="Device categories" rows={traffic.report.devices} /><Bars title="Acquisition channels" rows={traffic.report.channels} />
          <Bars title="Acquisition sources" rows={traffic.report.sources} /><Bars title="Most visited public pages" rows={traffic.report.pages} />
          <Bars title="Countries" rows={traffic.report.countries} />
        </div>
      </> : <p className={card}>{traffic.status === "unconfigured" ? "Google Analytics reporting is not configured in this environment." : "Google Analytics reporting is temporarily unavailable."}</p>}
    </section>

    {finance && <section aria-labelledby="finance">
      <h2 id="finance" className="v6-h2">Membership and financial activity</h2>
      <p className="mb-3 text-sm text-ink-muted">Stripe records synchronised to SimbaCasa · Current recurring amounts include tax.</p>
      <dl className="grid gap-3 sm:grid-cols-3">
        <Metric label="Monthly subscriptions · current" value={finance.current.monthly} />
        <Metric label="Annual subscriptions · current" value={finance.current.annual} />
        <div className={card}><dt>Standardised monthly recurring revenue</dt><dd className="font-retro text-3xl">{cash(finance.current.monthly_cents)}</dd><dd className="text-xs">Annual contributions divided by 12</dd></div>
      </dl>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <Bars title="Recorded billing activity · selected period" rows={finance.events.map(row => ({
          label: row.kind === "membership-invoice" ? "Paid recurring invoices recorded" : row.kind, count: row.count,
        }))} />
        <div className={card}>
          <h3 className="font-semibold">Recorded cash receipts · selected period</h3>
          {finance.receipts.length ? <ul className="my-2 text-sm">{finance.receipts.map(row => <li key={`${row.source}:${row.currency}`}>
            {row.source === "payment" ? "Membership payments" : "Voluntary contributions"} · {cash(row.cents, row.currency)} · {row.count} receipts
          </li>)}</ul> : <p className="my-2 text-sm">No matching receipts recorded.</p>}
          <p className="text-sm">Gross amounts before refunds. Joining contributions, provider payouts and a reconciled tax breakdown are unavailable in this report.</p>
          <Link href="/admin/membership" className="v6-link mt-2 inline-block">Membership history</Link>
        </div>
      </div>
    </section>}

    <section aria-labelledby="ai">
      <h2 id="ai" className="v6-h2 mb-2">AI-assisted publishing</h2>
      <p className={card}>Reliable totals, timing and costs are unavailable. The extraction cache does not retain historical request outcomes, token usage or provider billing.</p>
    </section>
  </main>;
}
