import Link from "next/link";
import { notFound } from "next/navigation";
import { ApplicationTransmission } from "@/components/v6/application-transmission";
import { HostedIdentityWindow } from "@/components/hosted-identity-window";

type Choices = Parameters<typeof HostedIdentityWindow>[0]["choices"];
type Attempt = NonNullable<Choices["attempt"]>;
type State = {
  label: string;
  status?: Attempt["status"];
  failureReason?: NonNullable<Attempt["failureReason"]>;
  stripe?: boolean;
  didit?: boolean;
  manual?: boolean;
  unavailable?: boolean;
  cleanup?: boolean;
  waitingFor?: "applicant" | "provider";
  provider?: "stripe-sandbox";
  expired?: boolean;
  limit?: Choices["limit"];
};

const states: Record<string, State> = {
  start: { label: "Start Didit verification" },
  pending: { label: "Verification pending", status: "pending", waitingFor: "provider" },
  continue: { label: "Left midway · Continue", status: "pending", waitingFor: "applicant" },
  unknown: { label: "Provider didn’t answer", status: "pending" },
  "stripe-continue": { label: "Stripe · Left midway", status: "pending", waitingFor: "applicant", provider: "stripe-sandbox", stripe: true, didit: false },
  "stripe-expired": { label: "Stripe · Expired", status: "pending", provider: "stripe-sandbox", stripe: true, didit: false, expired: true, cleanup: true },
  verified: { label: "Verification succeeded", status: "verified", didit: false },
  retry: { label: "Expired · Try again", status: "expired" },
  cancelled: { label: "Cancelled · Try again", status: "expired", failureReason: "cancelled" },
  inconclusive: { label: "Inconclusive · Try again", status: "inconclusive", failureReason: "retryable" },
  document: { label: "Unsupported document", status: "inconclusive", failureReason: "unsupported-document" },
  error: { label: "Service unavailable", unavailable: true },
  stripe: { label: "Stripe Identity fallback", stripe: true, didit: false },
  "stripe-failed": { label: "Stripe · Didn’t work either", status: "inconclusive", failureReason: "retryable", provider: "stripe-sandbox", stripe: true, didit: false },
  consent: { label: "Automated matching declined", status: "inconclusive", failureReason: "consent-declined", didit: false },
  review: { label: "Didit review", status: "inconclusive", failureReason: "human-review" },
  manual: { label: "Manual verification requested", manual: true, didit: false },
  "limit-person": { label: "Three checks used · Our team", status: "inconclusive", failureReason: "retryable", didit: false, limit: "person" },
  "limit-day": { label: "Daily limit reached · Our team", didit: false, limit: "day" },
  cleanup: { label: "Preparing another attempt", status: "inconclusive", cleanup: true, didit: false },
};

export default async function HostedIdentityReview({ searchParams }: {
  searchParams: Promise<{ state?: string; lang?: string; view?: string }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { state, lang, view } = await searchParams;
  if (state === "all") return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="v6-h1 mb-4">Identity verification screens</h1>
      <p className="mb-5 text-ink-muted">Local previews of the SimbaCasa screens before and after the provider-hosted check.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {Object.entries(states).map(([id, entry]) => (
          <Link className="btn btn-secondary" key={id} href={`?state=${id}`}>{entry.label}</Link>
        ))}
      </div>
    </div>
  );

  const stateId = state && Object.hasOwn(states, state) ? state : "start";
  const fixture = states[stateId];
  const query = new URLSearchParams({ state: stateId, ...(lang === "de" ? { lang } : {}) });
  const identityHref = `?${query}`;
  if (view === "application") return (
    <div className="mx-auto max-w-xl px-5 py-8">
      <Link href="?state=all" className="v6-link mb-3 inline-block">All verification screens</Link>
      <ApplicationTransmission de={lang === "de"} identityConfirmed={fixture.status === "verified"} identityHref={identityHref} />
    </div>
  );
  query.set("view", "application");
  const attempt = fixture.status ? {
    id: "local-preview-attempt",
    provider: fixture.provider ?? "didit-sandbox",
    status: fixture.status,
    failureReason: fixture.failureReason ?? null,
    hostedStartKey: "preview",
    expiresAt: new Date(fixture.expired ? "2026-01-01" : "2100-01-01"),
    evidenceCleanupQueuedAt: fixture.cleanup ? new Date() : null,
    evidenceCleanupCompletedAt: null,
  } as Attempt : undefined;
  const request = fixture.manual ? { manualRequestedAt: new Date() } as NonNullable<Choices["request"]> : fixture.cleanup
    ? { fallbackReason: "technical", fallbackAttemptId: attempt?.id } as NonNullable<Choices["request"]>
    : undefined;
  return <>
    <nav aria-label="Identity verification preview" className="mx-auto flex max-w-[510px] items-center justify-between gap-2 px-4 pt-3">
      <Link href="?state=all" className="v6-link action-text min-h-11 content-center">All verification screens</Link>
      <span className="text-sm text-ink-muted">{fixture.label}</span>
    </nav>
    <HostedIdentityWindow german={lang === "de"} applicationHref={`?${query}`} unavailable={Boolean(fixture.unavailable)} waitingFor={fixture.waitingFor}
      choices={{ attempt, request, didit: fixture.didit ?? true, stripe: Boolean(fixture.stripe),
        canSwitch: (fixture.didit ?? true) && !fixture.stripe, limit: fixture.limit ?? null }} />
  </>;
}
