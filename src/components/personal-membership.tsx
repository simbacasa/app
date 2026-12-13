import { membershipTaxNote } from "@/lib/membership-tax";
import { hasInvoiceReference } from "@/lib/stripe-membership";
import { ReturnToPublishingDraft } from "@/components/return-to-publishing-draft";
import Link from "next/link";
import type { billingFor, membershipHistory } from "@/lib/membership-renewal";
import { billingDate, contribution, plannedTermination, renewalTestEnabled, unpaidEndsAt, unusedContribution } from "@/lib/membership-contract";
import { membershipCopy } from "@/lib/membership-copy";
import { ManageMembership } from "@/components/manage-membership";
import { personalMembership, contributionName } from "@/lib/personal-membership";
import { chargingHasStarted } from "@/lib/publishing-rights";
import { LionSeal } from "@/components/v6/lion-seal";
import type { User } from "@/db/schema";
import type { MembershipLocale } from "@/lib/membership-contract";

export function PersonalMembership({ user, billing, payments, locale, checkout, available = true, standalone = false }: {
  user: User;
  billing: Awaited<ReturnType<typeof billingFor>>;
  payments: Awaited<ReturnType<typeof membershipHistory>>;
  locale: MembershipLocale;
  checkout?: string;
  available?: boolean;
  standalone?: boolean;
}) {
  const de = locale === "de";
  const taxNote = membershipTaxNote(locale);
  const copy = membershipCopy[locale];
  const now = new Date();
  const { current, paidHistory, billingActive, failed, paidCents } = personalMembership(billing, payments, now);
  const freePosting = !chargingHasStarted(now);
  const billingContact = process.env.MEMBERSHIP_BILLING_CONTACT;
  const billingPreview = process.env.NODE_ENV === "development" && billing?.subscriptionId === "sub_preview";
  const processing = (checkout === "returned" && !current && !billingActive) ||
    Boolean(billing?.checkoutId && !billing.subscriptionId && billing.status === "pending") ||
    Boolean(billing?.subscriptionId && !billingActive && !["active", "canceled", "withdrawn", "incomplete_expired"].includes(billing.status));
  const grace = billing?.graceUntil && billing.graceUntil > now;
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

  const contributionHeading = de ? "Dein Monatsbeitrag" : "Your monthly contribution";
  const month = de ? "Monat" : "month";
  if (!available) return (
    <section className="space-y-2" lang={locale}>
      <h2 className="v6-h1 text-petrol">{contributionHeading}</h2>
      <p role="status">{de ? "Dein Beitrag konnte nicht geladen werden. Bitte versuche es erneut." : "We couldn’t load your contribution. Please try again."}</p>
    </section>
  );
  return (
    <div className="space-y-4" lang={locale}>
      {standalone && <Link href={`/profile/membership?lang=${de ? "en" : "de"}`} className="v6-link">{copy.language}</Link>}
      <h2 className="v6-h1 text-petrol">{contributionHeading}</h2>
      <section className="space-y-4">
        {billingActive && billing && paidCents !== null ? (
          <>
            <section aria-labelledby="membership-summary" className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 id="membership-summary" className="v6-h2 text-petrol">
                    {billing.billingInterval === "month" ? contributionName(paidCents) : de ? "Jahresmitgliedschaft" : "Annual membership"}.
                  </h3>
                  <p className="mt-1 text-sm text-ink-muted">{de ? "Danke, dass du SimbaCasa unterstützt." : "Thank you for supporting SimbaCasa."}</p>
                </div>
                <LionSeal size={44} />
              </div>
              <p className="v6-h1 text-petrol">{contribution(paidCents, locale)} / {billing.billingInterval === "month" ? (de ? "Monat" : "month") : (de ? "Jahr" : "year")}</p>
              <p className="text-sm font-semibold text-petrol">{failed ? (de ? "Zahlung offen" : "Payment due") : billing.cancelAt
                ? (de ? `Aktiv bis ${billingDate(billing.cancelAt, locale)}` : `Active until ${billingDate(billing.cancelAt, locale)}`)
                : (de ? "Aktiv" : "Active")}</p>
              <dl className="grid grid-cols-2 gap-3">
                <MembershipFact label={de ? "Automatische Verlängerung" : "Automatic renewal"} value={billing.cancelAt ? (de ? "Aus" : "Off") : (de ? "An" : "On")} />
                {billing.cancelAt ? <MembershipFact label={de ? "Endet am" : "Ends on"} value={billingDate(billing.cancelAt, locale)} />
                  : billing.renewalAt && <MembershipFact label={de ? "Nächste Zahlung" : "Next payment"} value={billingDate(billing.renewalAt, locale)} />}
                {billing.startsAt && <MembershipFact label={de ? "Zahlende Mitgliedschaft seit" : "Paid membership started"} value={billingDate(billing.startsAt, locale)} />}
                {!billing.cancelAt && !failed && billing.contributionCents !== paidCents && <MembershipFact label={de ? "Nächster Beitrag" : "Next contribution"} value={contribution(billing.contributionCents, locale)} />}
              </dl>
            </section>
            {billing.cancelAt && <p>{de ? "Die automatische Verlängerung ist ausgeschaltet. Dein Konto, Profil und deine Verifizierung bleiben aktiv." : "Automatic renewal is off. Your account, profile and verification stay active."}</p>}
            {billing.cancelAt && <p>{billsAgain
              ? (de ? "Eine weitere Jahreszahlung ist vorgesehen. Ungenutzte Tage werden nach Vertragsende erstattet." : "One annual payment is still scheduled. Unused prepaid days will be refunded after termination.")
              : (de ? "Es ist keine weitere Zahlung vorgesehen. Du kannst bis zum Vertragsende veröffentlichen." : "No further payment is scheduled. Publishing access continues until termination.")}
               {" "}{de ? "Berechtigte Beiträge bleiben sichtbar und können vermittelt werden." : "Eligible live posts stay visible and matchable."}
              {refund > 0 && <> Expected refund · {contribution(refund, locale)}.</>}
            </p>}
            {failed && <p role="status">{freePosting
              ? (de ? "Die Zahlung ist fehlgeschlagen. Während unseres Starts kannst du weiterhin kostenlos veröffentlichen." : "Your payment failed. Posting is still free during our launch.")
              : grace ? (de ? `Die Zahlung ist fehlgeschlagen. Du kannst bis zum ${billingDate(billing.graceUntil!, locale)} veröffentlichen.` : `Your payment failed. Publishing stays available until ${billingDate(billing.graceUntil!, locale)}.`)
                : (de ? "Neue Beiträge und Änderungen sind pausiert. Deine aktiven Beiträge bleiben sichtbar." : "New publishing, editing and relisting are paused. Your live posts stay visible and matchable.")}</p>}
            {failed && terminationDue && <p>If unpaid, membership ends on {billingDate(terminationDue, locale)}.</p>}
            {taxNote && <p className="text-sm text-ink-muted">{taxNote}</p>}
            {renewalTestEnabled() && <ManageMembership locale={locale} cents={billing.contributionCents} paidCents={paidCents}
              renewal={billing.renewalAt ? billingDate(billing.renewalAt, locale) : ""} termination={billingDate(termination, locale)}
              cancelled={Boolean(billing.cancelAt)} canAdjust={billing.billingInterval === "month" && !billing.cancelAt && !failed}
              billsAgain={billsAgain} refund={refund} onHold={billing.status === "unpaid"}
              preview={billingPreview}
              hasPaymentHistory={paidHistory.length > 0} />}

          </>
        ) : processing ? (
          <p role="status">{copy.processing}</p>
        ) : current ? (
          <>
            <h2 className="v6-h2 text-petrol">{de ? "Aktiv bis" : "Active until"} {billingDate(current.endsAt, locale)}</h2>
            <p>{de ? "Dieser Zeitraum verlängert sich nicht automatisch." : "This period does not renew automatically."}</p>
          </>
        ) : (
          <>
            <p className="v6-h1 text-petrol">{de ? "0,00 €" : "€0.00"} / {month}</p>
            <h3 className="v6-h2 text-petrol">{user.memberStatus === "member"
              ? (de ? "Du bist Teil der Community." : "You’re part of the pride.")
              : (de ? "Dein Konto wird eingerichtet." : "Your account setup is in progress.")}</h3>
            {billing?.status === "withdrawn" && <p>{de ? "Deine zahlende Mitgliedschaft wurde widerrufen." : "Your paid membership was withdrawn."}</p>}
            {billing?.status === "canceled" && <p>{de ? "Deine zahlende Mitgliedschaft ist beendet." : "Your paid membership has ended."}</p>}
            {freePosting ? (
              <p>{de ? "Während unseres Starts ist das Veröffentlichen kostenlos. Ob du uns von Anfang an unterstützt, entscheidest du."
                : "Posting is free during our launch. Supporting us from the beginning is entirely optional."}</p>
            ) : <>
              <p>{de ? "Teil unserer Community zu sein ist kostenlos." : "Being part of our community is free."}</p>
              <h3 className="v6-h2 text-petrol">{de ? "Ein bisschen von allen, ein besserer Ort für alle." : "A little from everyone, a better place for all."}</h3>
              <p>{de ? "Unterstütze SimbaCasa mit einem Monatsbeitrag und schalte das Veröffentlichen frei."
                : "Support SimbaCasa with a monthly contribution and unlock publishing."}</p>
            </>}
            <p className="text-sm text-ink-muted">{de ? "Ab 5 € / Monat." : "Starting at €5 / month."}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <Link href={`/membership?lang=${locale}#choose-contribution`} className="btn btn-primary">{de ? "Beitrag auswählen" : "Choose your contribution"}</Link>
              <Link href={`/membership?lang=${locale}`} className="v6-link inline-flex min-h-11 items-center">{de ? "So funktioniert die Mitgliedschaft" : "How membership works"}</Link>
            </div>
          </>
        )}
      </section>
      {(current || grace || checkout === "returned") && <ReturnToPublishingDraft german={de} ownerId={user.id}
        paid={Boolean(current?.source === "payment")} canResume={Boolean(current || grace)} checkoutReturned={checkout === "returned"} />}
      {paidHistory.length > 0 && (
        <details id="payment-history" className="scroll-mt-6">
          <summary className="v6-link min-h-11 cursor-pointer py-3">{de ? "Zahlungsverlauf" : "Payment history"}</summary>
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
        </details>
      )}
      {current?.source === "payment" && billing?.status !== "withdrawn" && (
        <Link href={de ? "/membership/withdraw?lang=de" : "/membership/withdraw"} className="v6-link inline-flex min-h-11 items-center text-sm">
          {de ? "Vertrag widerrufen" : "Withdraw from contract"}
        </Link>
      )}
      <Link href={de ? "/terms#mitgliedschaft" : "/terms#membership"} className="v6-link inline-flex min-h-11 items-center text-sm">
        {de ? "Mitgliedschaft und Zahlungen" : "Membership and payment terms"}
      </Link>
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
