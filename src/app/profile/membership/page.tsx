import { membershipTaxNote } from "@/lib/membership-tax";
import { hasInvoiceReference } from "@/lib/stripe-membership";
import { BackLink } from "@/components/v6/back-link";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { ReturnToPublishingDraft } from "@/components/return-to-publishing-draft";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { billingFor, membershipHistory } from "@/lib/membership-renewal";
import { billingDate, contribution, plannedTermination, renewalTestEnabled, unpaidEndsAt, unusedContribution } from "@/lib/membership-contract";
import { membershipCopy, membershipLocale } from "@/lib/membership-copy";
import { ManageMembership } from "@/components/manage-membership";

export const dynamic = "force-dynamic";
export const metadata = { title: "Membership · SimbaCasa", robots: { index: false } };

export default async function ProfileMembership({ searchParams }: { searchParams: Promise<{ checkout?: string; lang?: string }> }) {
  const [user, { checkout, lang }] = await Promise.all([currentUser(), searchParams]);
  if (!user || user.isBanned) redirect("/sign-in?next=/profile/membership");
  const [billing, payments] = await Promise.all([billingFor(user.id), membershipHistory(user.id)]);
  const locale = membershipLocale(lang);
  const de = locale === "de";
  const taxNote = membershipTaxNote(locale);
  const copy = membershipCopy[locale];
  const now = new Date();
  const paidHistory = payments.filter((payment) => payment.amountCents !== null);
  const billingContact = process.env.MEMBERSHIP_BILLING_CONTACT;
  const billingPreview = process.env.NODE_ENV === "development" && billing?.subscriptionId === "sub_preview";
  const current = payments.find((p) => p.startsAt <= now && p.endsAt > now);
  const billingActive = billing?.subscriptionId && ["active", "past_due", "unpaid"].includes(billing.status);
  const grace = billing?.graceUntil && billing.graceUntil > now;
  const failed = billing?.status === "past_due" || billing?.status === "unpaid";
  const paidCents = current?.amountCents ?? payments.find((p) => p.amountCents)?.amountCents ?? billing?.contributionCents ?? 0;
  let termination = billing?.cancelAt ?? billing?.renewalAt ?? now;
  if (billing?.billingInterval === "year" && billing.startsAt && !billing.cancelAt) {
    const initialEnd = new Date(billing.startsAt);
    initialEnd.setUTCFullYear(initialEnd.getUTCFullYear() + 1);
    termination = plannedTermination(now, billing.firstTermEndsAt ?? initialEnd);
  }

  const billsAgain = billing?.renewalAt ? termination > billing.renewalAt : false;
  const refund = current && termination < current.endsAt
    ? unusedContribution(current.amountCents ?? 0, current.startsAt, current.endsAt, termination) : 0;
  const terminationDue = billing?.failedPeriodAt ? unpaidEndsAt(billing.failedPeriodAt) : null;

  return (
    <div className="mx-auto max-w-2xl px-5 py-8" lang={locale}>
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <BackLink href="/profile">{de ? "Zurück zum Profil" : "Back to profile"}</BackLink>
        <Link href={`/profile/membership?lang=${de ? "en" : "de"}`} className="v6-link text-sm">{copy.language}</Link>
      </div>
      <header className="mt-6 sm:mt-8">
        <h1 className="v6-h1">{de ? "Deine Mitgliedschaft" : "Your membership"}</h1>
        <p className="mt-3 max-w-prose text-pretty leading-relaxed text-ink-muted">{copy.free}</p>
        <Link href={de ? "/terms#mitgliedschaft" : "/terms#membership"} className="v6-link mt-2 inline-block text-sm">
          {de ? "Mitgliedschaft und Zahlungen" : "Membership and payment terms"}
        </Link>
      </header>
      {checkout === "returned" && !current && <p role="status" className="mt-4">{copy.processing}</p>}
      <section className="mt-6 space-y-4">
        {billingActive && billing ? (
          <>
            <section className="border border-petrol" aria-labelledby="membership-summary">
              <WindowTitleBar label={<h2 id="membership-summary">{de ? "Mitgliedschaft im Überblick" : "Membership details"}</h2>} />
              <dl className="grid gap-x-6 gap-y-4 bg-gold-tint px-4 py-4 sm:grid-cols-2 sm:px-6 sm:py-5">
                <div>
                  <dt className="text-sm text-ink-muted">Status</dt>
                  <dd className="mt-1 font-semibold text-petrol">{failed ? (de ? "Zahlung offen" : "Payment due") : billing.cancelAt ? (de ? "Gekündigt" : "Ending after cancellation") : (de ? "Aktiv" : "Active")}</dd>
                </div>
                <div>
                  <dt className="text-sm text-ink-muted">{billing.billingInterval === "month"
                    ? (de ? "Aktueller Monatsbeitrag" : "Current monthly contribution")
                    : (de ? "Bisheriger Jahresbeitrag" : "Current legacy annual contribution")}</dt>
                  <dd className="v6-h2 mt-1 tabular-nums text-petrol">{contribution(paidCents, locale)}</dd>
                </div>
              </dl>
              <dl className="grid grid-cols-2 gap-4 border-t border-line px-4 py-4 sm:px-6 sm:py-5">
                <MembershipFact label={de ? "Automatische Verlängerung" : "Automatic renewal"} value={billing.cancelAt ? (de ? "Aus" : "Off") : (de ? "An" : "On")} />
                {billing.cancelAt ? <MembershipFact label={de ? "Endet am" : "Ends on"} value={billingDate(billing.cancelAt, locale)} />
                  : billing.renewalAt && <MembershipFact label={de ? "Nächste Verlängerung" : "Next renewal"} value={billingDate(billing.renewalAt, locale)} />}
                {billing.startsAt && <MembershipFact label={de ? "Mitglied seit" : "Membership started"} value={billingDate(billing.startsAt, locale)} />}
                {!billing.cancelAt && billing.contributionCents !== paidCents && <MembershipFact label={de ? "Nächster Beitrag" : "Next contribution"} value={contribution(billing.contributionCents, locale)} />}
              </dl>
            </section>
            {billing.cancelAt && <p>{de ? "Die automatische Verlängerung ist ausgeschaltet. Dein Konto, Profil und deine Verifizierung bleiben aktiv." : "Automatic renewal is off. Your account, profile and verification stay active."}</p>}
            {billing.cancelAt && <p>{billsAgain
              ? (de ? "Eine weitere Jahreszahlung ist vorgesehen. Ungenutzte Tage werden nach Vertragsende erstattet." : "One annual payment is still scheduled. Unused prepaid days will be refunded after termination.")
              : (de ? "Es ist keine weitere Zahlung vorgesehen. Du kannst bis zum Vertragsende veröffentlichen." : "No further payment is scheduled. Publishing access continues until termination.")}
               {" "}{de ? "Berechtigte Beiträge bleiben sichtbar und können vermittelt werden." : "Eligible live posts stay visible and matchable."}
              {refund > 0 && <> Expected refund · {contribution(refund, locale)}.</>}
            </p>}
            {failed && <p role="status">{grace ? (`Your payment failed. Publishing stays available until ${billingDate(billing.graceUntil!, locale)}.`)
              : ("New publishing, editing and relisting are paused. Your live posts stay visible and matchable.")}</p>}
            {failed && terminationDue && <p>If unpaid, membership ends on {billingDate(terminationDue, locale)}.</p>}
            {taxNote && <p className="text-sm text-ink-muted">{taxNote}</p>}
            {renewalTestEnabled() && <ManageMembership locale={locale} cents={billing.contributionCents} paidCents={paidCents}
              renewal={billing.renewalAt ? billingDate(billing.renewalAt, locale) : ""} termination={billingDate(termination, locale)}
              cancelled={Boolean(billing.cancelAt)} canAdjust={billing.billingInterval === "month" && !billing.cancelAt && !failed}
              billsAgain={billsAgain} refund={refund} onHold={billing.status === "unpaid"}
              preview={billingPreview}
              hasPaymentHistory={paidHistory.length > 0} />}
            {renewalTestEnabled() && <p className="wrap-break-word text-sm text-ink-muted">Contract reference · {billing.subscriptionId}</p>}
          </>
        ) : current ? (
          <>
            <p>Your paid membership runs until {billingDate(current.endsAt, locale)}.</p>
            <p>Automatic renewal is off. You can start a monthly membership when your current paid period ends.</p>
          </>
        ) : (
          <>
            {billing?.status === "withdrawn" && <p>Your paid membership was withdrawn.</p>}
            {billing?.status === "canceled" && <p>Your membership has ended. Eligible live posts stay visible. A new membership is needed for publishing and substantial edits.</p>}
            <p>You’re part of SimbaCasa. Become a member whenever you’re ready.</p>
            <p>Community · {user.memberStatus === "member" ? ("Approved") : ("Setup in progress")} · {user.idCheckStatus === "verified" ? ("Identity verified") : ("Identity not yet verified")}</p>
            <Link href={`/membership?lang=${locale}`} className="btn btn-primary">{de ? "Mitgliedschaft ansehen" : "Explore membership"}</Link>
          </>
        )}
      </section>
      {(current || grace || checkout === "returned") && <ReturnToPublishingDraft german={de} ownerId={user.id}
        paid={Boolean(current?.source === "payment")} canResume={Boolean(current || grace)} checkoutReturned={checkout === "returned"} />}
      {paidHistory.length > 0 && (
        <section id="payment-history" className="mt-8 scroll-mt-6 border border-petrol" aria-labelledby="membership-payment-history">
          <WindowTitleBar label={<h2 id="membership-payment-history">{de ? "Zahlungsverlauf" : "Payment history"}</h2>} />
          <ul className="divide-y divide-line">
            {paidHistory.map((payment) => (
              <li key={payment.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
                <time dateTime={payment.createdAt.toISOString()} className="text-sm text-ink-muted">
                  {billingDate(payment.createdAt, locale)}
                </time>
                <span className="text-sm text-ink-muted">{de ? "Bezahlt" : "Paid"}</span>
                {payment.amountCents !== null && (
                  <span className="shrink-0 font-semibold tabular-nums text-petrol">
                    {contribution(payment.amountCents, locale)}
                  </span>
                )}
                {!billingPreview && hasInvoiceReference(payment.externalRef) && (
                  <a className="v6-link text-sm" href={`/api/membership/invoices/${payment.id}`}>{de ? "Rechnung als PDF" : "Download invoice PDF"}</a>
                )}
              </li>
            ))}
          </ul>
          {billingContact && (
            <p className="border-t border-line px-4 py-3 text-sm text-ink-muted sm:px-6">
              Need an invoice with your personal or company billing details?{" "}
              <a className="v6-link" href={`mailto:${billingContact}`}>Contact us.</a>
            </p>
          )}
        </section>
      )}
    </div>
  );
}


function MembershipFact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="mt-1 font-medium">{value}</dd>
    </div>
  );
}
