import { LISTING_GRACE_DAYS } from "@/lib/listing-visibility-policy";
import { scheduledMembershipChange } from "@/lib/membership-renewal";
import { inFreeLaunch } from "@/lib/community-activation-policy";
import { readContractConfirmation } from "@/lib/membership-contract-email";
import { ContactUs } from "@/components/contact-us";
import { Notification } from "@/components/v6/notification";
import { membershipTaxNote } from "@/lib/membership-tax";
import { hasInvoiceReference } from "@/lib/stripe-membership";
import { ReturnToPublishingDraft } from "@/components/return-to-publishing-draft";
import Link from "next/link";
import { MembershipManagement } from "@/components/membership-management";
import { declarationDetails } from "@/lib/membership-declaration-prefill";
import { MembershipDeclarationLink } from "@/components/membership-declaration-link";
import type { billingFor, membershipHistory } from "@/lib/membership-renewal";
import { cancelsAtPeriodEnd, billingDate, contribution, plannedTermination, renewalTestEnabled, unpaidEndsAt, unusedContribution } from "@/lib/membership-contract";
import { membershipCopy } from "@/lib/membership-copy";
import { ManageMembership } from "@/components/manage-membership";
import { personalMembership, contributionName } from "@/lib/personal-membership";
import { onboardingReady } from "@/lib/onboarding-progress";
import { LionSeal } from "@/components/v6/lion-seal";
import type { User } from "@/db/schema";
import type { MembershipLocale } from "@/lib/membership-contract";

export async function PersonalMembership({ user, billing, payments, locale, checkout, available = true, standalone = false, launchPreview }: {
  user: User;
  billing: Awaited<ReturnType<typeof billingFor>>;
  payments: Awaited<ReturnType<typeof membershipHistory>>;
  locale: MembershipLocale;
  checkout?: string;
  available?: boolean;
  standalone?: boolean;
  launchPreview?: boolean;
}) {
  const de = locale === "de";
  const taxNote = membershipTaxNote(locale);
  const copy = membershipCopy[locale];
  const now = new Date();
  const { current, paidHistory, billingActive, failed, paidCents } = personalMembership(billing, payments, now);
  const freePosting = process.env.NODE_ENV === "development" && launchPreview !== undefined ? launchPreview : inFreeLaunch(now, "publishing");
  const billingContact = process.env.MEMBERSHIP_BILLING_CONTACT;
  const billingPreview = process.env.NODE_ENV === "development" && billing?.subscriptionId === "sub_preview";
  const scheduled = billing?.subscriptionId && !billingPreview ? await scheduledMembershipChange(user.id).catch(() => undefined) : undefined;
  const processing = (checkout === "returned" && !current && !billingActive) ||
    Boolean(billing?.checkoutId && !billing.subscriptionId && billing.status === "pending") ||
    Boolean(billing?.subscriptionId && !billingActive && !["active", "canceled", "withdrawn", "incomplete_expired"].includes(billing.status));
  const lastPaidEnd = paidHistory.find(period => period.endsAt <= now)?.endsAt;
  const graceEndsAt = lastPaidEnd && new Date(lastPaidEnd.getTime() + LISTING_GRACE_DAYS * 86_400_000);
  const grace = !current && graceEndsAt && graceEndsAt > now;
  let termination = billing?.cancelAt ?? billing?.renewalAt ?? now;
  if (billing?.billingInterval === "year" && !cancelsAtPeriodEnd(billing.consentVersion) && billing.startsAt && !billing.cancelAt) {
    const initialEnd = new Date(billing.startsAt);
    initialEnd.setUTCFullYear(initialEnd.getUTCFullYear() + 1);
    termination = plannedTermination(now, billing.firstTermEndsAt ?? initialEnd);
  }

  const billsAgain = billing?.renewalAt ? termination > billing.renewalAt : false;
  const refund = current && termination < current.endsAt
    ? unusedContribution(current.amountCents ?? 0, current.startsAt, current.endsAt, termination) : 0;
  const terminationDue = billing?.failedPeriodAt ? unpaidEndsAt(billing.failedPeriodAt) : null;

  const contributionHeading = billing?.billingInterval === "year"
    ? (de ? "Dein Jahresbeitrag" : "Your annual contribution")
    : (de ? "Dein Beitrag" : "Your contribution");
  const communityOnly = !billingActive && !processing && !current;
  const month = de ? "Monat" : "month";
  const secondaryLinkClass = "v6-link inline-flex min-h-11 items-center text-sm";
  const termsLink = <Link href={de ? "/legal?lang=de#terms-membership" : "/legal?lang=en#terms-membership"} className={secondaryLinkClass}>
    {de ? "Mitgliedschaft und Zahlungen" : "Membership and payment terms"}
  </Link>;
  const footer = standalone ? <footer className="flex flex-wrap items-center gap-x-5 gap-y-1">
    {termsLink}
    <ContactUs topic="account" context="membership" email={user.accountEmail} className={secondaryLinkClass} />
  </footer> : termsLink;
  if (!available) return (
    <section className="space-y-2" lang={locale}>
      <Notification tone="error" announce="off">{de ? "Dein Beitrag konnte nicht geladen werden. Bitte versuche es erneut." : "We couldn’t load your contribution. Please try again."}</Notification>
      {standalone && footer}
    </section>
  );
  const contract = renewalTestEnabled() && !billingPreview && billing?.subscriptionId
    ? await readContractConfirmation(user.id, billing.subscriptionId).catch(() => null) : null;
  return (
    <MembershipManagement details={declarationDetails(user, billing, payments, locale)} locale={locale}>
    <div className={communityOnly ? "space-y-2" : "space-y-4"} lang={locale}>
      {billingActive && <p className="font-retro text-xl text-petrol">{contributionHeading}</p>}
      <section className={communityOnly ? "space-y-2" : "space-y-4"}>
        {billingActive && billing && paidCents !== null ? (
          <>
            <section aria-labelledby="membership-summary" className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="v6-h1 text-petrol">{contribution(paidCents, locale)} <span className="font-sans text-sm font-normal">/ {billing.billingInterval === "month" ? month : de ? "Jahr" : "year"}</span></p>
                  <h3 id="membership-summary" className="text-sm font-semibold text-petrol">{billing.billingInterval === "month" ? contributionName(paidCents) : de ? "Jahresmitgliedschaft" : "Annual membership"}</h3>
                </div>
                <LionSeal size={48} />
              </div>
              <p className="text-sm font-semibold text-petrol">{failed ? (de ? "Zahlung offen" : "Payment due") : billing.cancelAt
                ? (de ? `Aktiv bis ${billingDate(billing.cancelAt, locale)}` : `Active until ${billingDate(billing.cancelAt, locale)}`)
                : (de ? "Aktiv" : "Active")}</p>
              <dl className="grid grid-cols-2 gap-3">
                <MembershipFact label={de ? "Automatische Verlängerung" : "Automatic renewal"} value={billing.cancelAt ? (de ? "Aus" : "Off") : (de ? "An" : "On")} />
                {billing.cancelAt ? <MembershipFact label={de ? "Endet am" : "Ends on"} value={billingDate(billing.cancelAt, locale)} />
                  : billing.renewalAt && <MembershipFact label={de ? "Nächste Zahlung" : "Next payment"} value={billingDate(billing.renewalAt, locale)} />}
                {billing.startsAt && <MembershipFact label={de ? "Zahlende Mitgliedschaft seit" : "Paid membership started"} value={billingDate(billing.startsAt, locale)} />}
                {scheduled && <MembershipFact label={de ? "Geplanter Beitrag" : "Scheduled contribution"}
                  value={`${contribution(scheduled.contributionCents, locale)} / ${scheduled.billingInterval === "year" ? (de ? "Jahr" : "year") : (de ? "Monat" : "month")} · ${billingDate(scheduled.effectiveAt, locale)}`} />}
                {!billing.cancelAt && !failed && billing.contributionCents !== paidCents && <MembershipFact label={de ? "Nächster Beitrag" : "Next contribution"} value={contribution(billing.contributionCents, locale)} />}
              </dl>
            </section>
            {billing.cancelAt && <p>{de ? "Die automatische Verlängerung ist ausgeschaltet. Dein Konto, Profil und deine Verifizierung bleiben aktiv." : "Automatic renewal is off. Your account, profile and verification stay active."}</p>}
            {billing.cancelAt && <p>{billsAgain
              ? (de ? "Eine weitere Jahreszahlung ist vorgesehen. Ungenutzte Tage werden nach Vertragsende erstattet." : "One annual payment is still scheduled. Unused prepaid days will be refunded after termination.")
              : (de ? "Es ist keine weitere Zahlung vorgesehen. Du kannst bis zum Vertragsende veröffentlichen." : "No further payment is scheduled. Publishing access continues until termination.")}
               {" "}{de ? "Berechtigte Beiträge bleiben sichtbar und können vermittelt werden." : "Eligible live posts stay visible and matchable."}
              {refund > 0 && <> {de ? "Voraussichtliche Erstattung" : "Expected refund"} · {contribution(refund, locale)}.</>}
            </p>}
            {failed && <Notification tone="action" announce="off">{freePosting
              ? (de ? "Die Zahlung ist fehlgeschlagen. Während unseres Starts kannst du weiterhin kostenlos veröffentlichen." : "Your payment failed. Posting is still free during our launch.")
              : grace ? (de ? `Die Zahlung ist fehlgeschlagen. Neue Beiträge brauchen eine bestätigte Zahlung. Für bestehende Beiträge gilt die siebentägige Übergangsfrist.` : `Your payment failed. New posts require a confirmed payment. Existing eligible posts have a seven-day grace period.`)
                : (de ? "Neue Beiträge sind pausiert. Geschützte Startbeiträge bleiben sichtbar." : "New publishing is paused. Protected launch posts stay visible.")}</Notification>}
            {failed && terminationDue && <p>{de ? "Ohne Zahlung endet die Mitgliedschaft am" : "If unpaid, membership ends on"} {billingDate(terminationDue, locale)}.</p>}
            {taxNote && <p className="text-sm text-ink-muted">{taxNote}</p>}
            {renewalTestEnabled() && <ManageMembership interval={billing.billingInterval} locale={locale} cents={billing.contributionCents} paidCents={paidCents}
              renewal={billing.renewalAt ? billingDate(billing.renewalAt, locale) : ""}
              cancelled={Boolean(billing.cancelAt)} canAdjust={!billing.cancelAt && !failed}
              onHold={billing.status === "unpaid"}
              preview={billingPreview}
              hasPaymentHistory={paidHistory.length > 0} billingEmail={billing.email} />}

          </>
        ) : processing ? (
          <Notification>{copy.processing}</Notification>
        ) : current ? (
          <>
            <h2 className="v6-h2 text-petrol">{current.source === "payment"
              ? (de ? "Aktiv bis" : "Active until")
              : (de ? "Veröffentlichen möglich bis" : "Publishing access until")} {billingDate(current.endsAt, locale)}</h2>
            {current.source === "payment" && current.amountCents !== null && (
              <MembershipFact label={de ? "Beitrag für diesen Zeitraum" : "Contribution for this period"} value={contribution(current.amountCents, locale)} />
            )}
            <p>{de ? "Dieser Zeitraum verlängert sich nicht automatisch." : "This period does not renew automatically."}</p>
          </>
        ) : onboardingReady(user) ? (
          <>
            <div className="flex items-center justify-between gap-3">
              <h2 className="v6-h2 text-petrol">{de ? "Community-Mitglied" : "Community member"}</h2>
              <LionSeal size={48} />
            </div>
            <h3 className="v6-h2 text-petrol">{de ? "Ein bisschen von allen, ein besserer Ort für alle." : "A little from everyone, a better place for all."}</h3>
            <p className="text-sm text-ink-muted">{de ? "Dein Beitrag hilft uns, SimbaCasa unabhängig, fair und zugänglich zu halten." : "Your contribution helps us keep SimbaCasa independent, fair and accessible."}</p>
            {billing?.status === "withdrawn" && <Notification announce="off">{de ? "Deine zahlende Mitgliedschaft wurde widerrufen." : "Your paid membership was withdrawn."}</Notification>}
            {billing?.status === "canceled" && <Notification announce="off">{de ? "Deine zahlende Mitgliedschaft ist beendet. Dein verifizierter Community-Zugang bleibt bestehen." : "Your paid membership has ended. Your verified community access continues."}</Notification>}
            {grace && billing?.status !== "withdrawn" && <p className="text-sm text-ink-muted">
              {de ? "Berechtigte bezahlte Beiträge bleiben sichtbar bis" : "Eligible paid posts stay visible until"} {billingDate(graceEndsAt, locale)}.
            </p>}
            {freePosting && standalone && <Notification tone="action" announce="off" title={de ? "Unsere ersten sechs Wochen" : "Our first six weeks"}>
              {de ? "Während unseres Starts ist das Veröffentlichen kostenlos. Ob du uns von Anfang an unterstützt, entscheidest du."
                : "Posting is free during our launch. Supporting us from the beginning is entirely optional."}
            </Notification>}
            <p className="text-sm text-ink-muted">{de ? "Jahresmitgliedschaft zum Veröffentlichen ab 20 € / Jahr." : "Annual publishing membership from €20 / year."}</p>
            <Link href={`/membership?lang=${locale}`} className="btn btn-primary min-h-11">{de ? "Wähle deinen Beitrag ›" : "Choose your contribution ›"}</Link>
          </>
        ) : (
          <h2 className="v6-h2 text-petrol">{de ? "Einrichtung läuft" : "Setup in progress"}</h2>
        )}
        {(billingActive || current?.source === "payment") && billing?.status !== "withdrawn" && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <MembershipDeclarationLink de={de} className="v6-link inline-flex min-h-11 items-center text-sm">
              {de ? "Mitgliedschaft kündigen" : "Cancel membership"}
            </MembershipDeclarationLink>
            <MembershipDeclarationLink withdraw de={de} className="v6-link inline-flex min-h-11 items-center text-sm font-semibold">
              {de ? "Vertrag widerrufen" : "Withdraw from contract"}
            </MembershipDeclarationLink>
          </div>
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
      {contract && <a className="v6-link inline-flex min-h-11 items-center text-sm" href="/api/membership/contract">
        {de ? "Vertragsbestätigung speichern" : "Download contract confirmation"}
      </a>}
      {footer}
    </div>
    </MembershipManagement>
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
