import Link from "next/link";
import { diditProvider, stripeIdentityProvider } from "@/lib/hosted-identity-policy";
import { identitySandboxProviderLabels, type ProviderSwitch, type identitySandboxOverview, type identitySandboxStats } from "@/lib/identity-sandbox-overview";

type Overview = Awaited<ReturnType<typeof identitySandboxOverview>>;

export function HqIdentitySandboxActivity({ userId, overview, canReview, stripeAllowed, switched }: {
  userId: string; overview: Overview; canReview: boolean; stripeAllowed: boolean; switched: boolean;
}) {
  const attempts = overview.history.get(userId) ?? [];
  const request = overview.requests.get(userId);
  const current = attempts.find(attempt => !attempt.supersededAt);
  if (!current && !request && !canReview) return null;
  return <section className="mt-3 space-y-2 border-t border-line pt-3 text-sm" aria-label="Hosted identity verification">
    {current && <h4 className="font-medium">{identitySandboxProviderLabels[current.provider] ?? current.provider} · {attempts.length} {attempts.length === 1 ? "attempt" : "attempts"}</h4>}
    {request?.manualRequestedAt && <p>Manual review requested on {request.manualRequestedAt.toLocaleDateString("en-GB")}.</p>}
    {switched ? <p>Reported a problem with Didit and switched to Stripe Identity.</p> : request?.fallbackReason && <p>Alternative verification authorised · {request.fallbackReason}.</p>}
    {attempts.length > 0 && <details open>
      <summary className="cursor-pointer">Verification history</summary>
      <ul className="mt-2 space-y-1">
        {attempts.map(row => <li key={row.id}>
          {row.createdAt.toLocaleDateString("en-GB")} · {identitySandboxProviderLabels[row.provider] ?? row.provider} ·{" "}
          {row.status === "pending" && row.expiresAt <= new Date() ? "expired" : row.status}
          {row.failureReason ? ` · ${row.failureReason}` : ""}
          {row.retries ? ` · ${row.retries} hosted retries` : ""}
          {row.cleaned ? " · Evidence deletion confirmed" : row.redactionRequested ? " · Redaction requested" : row.queued ? " · Cleanup queued" : ""}
          {row.supersededAt ? " · Superseded" : ""}
        </li>)}
      </ul>
    </details>}
    {canReview && !request?.manualRequestedAt && current?.status !== "verified" && <>
      {stripeAllowed && current?.provider === diditProvider && !request?.fallbackReason &&
        <form action="/api/admin/identity-sandbox" method="post" className="space-y-2">
          <input type="hidden" name="userId" value={userId} />
          <input type="hidden" name="action" value="fallback" />
          <label className="block"><span className="label">Alternative verification justification</span>
            <select className="field" name="reason">
              <option value="technical">Technical difficulty</option>
              <option value="unsupported-document">Unsupported document</option>
            </select>
          </label>
          <label className="flex items-start gap-2">
            <input type="checkbox" name="reviewed" value="yes" required />I reviewed the result and found no indication of fraud or facial mismatch.
          </label>
          <button type="submit" className="btn btn-secondary">Authorise alternative verification</button>
        </form>}
      <form action="/api/admin/identity-sandbox" method="post">
        <input type="hidden" name="userId" value={userId} />
        <input type="hidden" name="action" value="manual" />
        <button type="submit" className="btn btn-secondary">Request manual review</button>
      </form>
    </>}
  </section>;
}

export function HqIdentitySandboxSummary({ stats, primary, canConfigure, switches }: {
  stats: Awaited<ReturnType<typeof identitySandboxStats>>;
  primary: string;
  canConfigure: boolean;
  switches: ProviderSwitch[];
}) {
  return <section className="mt-4 space-y-2 text-sm" aria-label="Verification providers">
    <h3 className="font-medium">Verification providers</h3>
    <p>Primary: {identitySandboxProviderLabels[primary]} · Secondary: {identitySandboxProviderLabels[primary === diditProvider ? stripeIdentityProvider : diditProvider]}</p>
    {stats.map(row => <p key={row.provider}>{identitySandboxProviderLabels[row.provider]} · {row.verified}/{row.starts} verified
      · {row.retries} same-provider retries · {row.switches}/{row.starts} starts after fallback
      {row.verification_seconds !== null ? ` · ${row.verification_seconds}s mean time to verification` : ""}
      {row.estimate !== null ? ` · estimated USD ${row.estimate.toFixed(2)} at configured cost per start` : ""}</p>)}
    {switches.length > 0 && <details>
      <summary className="cursor-pointer">Switched from Didit to Stripe Identity ({switches.length})</summary>
      <ul className="mt-2 space-y-1">
        {switches.map(person => <li key={person.id}>
          <Link href={`/admin?member=${encodeURIComponent(person.id)}#member-detail`} className="v6-link">{person.name?.trim() || "No name"}</Link>
          {" "}· {person.at.toLocaleDateString("en-GB")} · {person.passed ? "Passed with Stripe Identity" : "Not passed yet"}
        </li>)}
      </ul>
    </details>}
    {canConfigure && <form action="/api/admin/identity-sandbox" method="post" className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="action" value="routing" />
      <label><span className="label">Primary provider</span>
        <select name="provider" className="field" defaultValue={primary}>
          <option value={diditProvider}>{identitySandboxProviderLabels[diditProvider]}</option>
          <option value={stripeIdentityProvider}>{identitySandboxProviderLabels[stripeIdentityProvider]}</option>
        </select>
      </label>
      <button className="btn btn-secondary" type="submit">Save provider order</button>
    </form>}
  </section>;
}
