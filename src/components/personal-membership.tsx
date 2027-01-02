import { LISTING_GRACE_DAYS } from "@/lib/listing-visibility-policy";
import { scheduledMembershipChange } from "@/lib/membership-renewal";
import { freePostingText } from "@/lib/launch-copy";
import { inFreeLaunch } from "@/lib/community-activation-policy";
import { readContractConfirmation } from "@/lib/membership-contract-email";
import { ContactUs } from "@/components/contact-us";
import { Notification } from "@/components/v6/notification";
import { membershipTaxNote } from "@/lib/membership-tax";
import { hasDownloadableInvoice } from "@/lib/membership-invoice-records";
import { ReturnToPublishingDraft } from "@/components/return-to-publishing-draft";
import Link from "next/link";
import { membershipLinkClass } from "@/lib/membership-link-class";
import { MembershipManagement, MembershipView } from "@/components/membership-management";
import { declarationDetails } from "@/lib/membership-declaration-prefill";
import { effectiveWithdrawalDeclarations, hasPendingWithdrawal } from "@/lib/membership-declaration";
import { MembershipDeclarationLink } from "@/components/membership-declaration-link";
import type { billingFor, membershipHistory } from "@/lib/membership-renewal";
import { billingDate, contribution, membershipPaymentsEnabled, unpaidEndsAt, unusedContribution } from "@/lib/membership-contract";
import { membershipCopy } from "@/lib/membership-copy";
import { ManageMembership } from "@/components/manage-membership";
import { personalMembership } from "@/lib/personal-membership";
import { onboardingReady } from "@/lib/onboarding-progress";
import { LionSeal } from "@/components/v6/lion-seal";
import type { ReactNode } from "react";
import type { User } from "@/db/schema";
import type { MembershipLocale } from "@/lib/membership-contract";

export async function PersonalMembership({ user, billing, payments, locale, checkout, available = true, standalone = false, historyOnly = false, contributionLocked = false, launchPreview, footerLink, top }: {
  user: User;
  billing: Awaited<ReturnType<typeof billingFor>>;
  payments: Awaited<ReturnType<typeof membershipHistory>>;
  locale: MembershipLocale;
  checkout?: string;
  available?: boolean;
  standalone?: boolean;
  launchPreview?: boolean;
  contributionLocked?: boolean;
  historyOnly?: boolean;
  /** One more quiet link at the bottom. */
  footerLink?: ReactNode;
  /** Shown above the page, but not above what its links open. */
  top?: ReactNode;
}) {
  const de = locale === "de";
  const taxNote = membershipTaxNote(locale);
  const copy = membershipCopy[locale];
  const now = new Date();
  const { current, paidHistory, billingActive, failed, paidCents } = personalMembership(billing, payments, now);
  const freePosting = process.env.NODE_ENV === "development" && launchPreview !== undefined ? launchPreview : inFreeLaunch(now);
  const billingContact = process.env.MEMBERSHIP_BILLING_CONTACT;
  const billingPreview = process.env.NODE_ENV === "development" && billing?.subscriptionId === "sub_preview";
  const withdrawals = available && !billingPreview && paidHistory.length > 0
    ? await effectiveWithdrawalDeclarations(user.id) : [];
  const withdrawalPending = Boolean(billing?.subscriptionId && !billingPreview && billing.status !== "withdrawn"
    && await hasPendingWithdrawal(user.id, billing.subscriptionId));
  const scheduled = billing?.subscriptionId && !billingPreview ? await scheduledMembershipChange(user.id).catch(() => undefined) : undefined;
  const processing = Boolean(billing?.checkoutId && !billing.subscriptionId && billing.status === "pending") ||
    Boolean(billing?.subscriptionId && !billingActive && !["active", "canceled", "withdrawn", "incomplete_expired"].includes(billing.status));
  const lastPaidEnd = paidHistory.find(period => period.endsAt <= now)?.endsAt;
  const graceEndsAt = lastPaidEnd && new Date(lastPaidEnd.getTime() + LISTING_GRACE_DAYS * 86_400_000);
  const grace = !current && graceEndsAt && graceEndsAt > now;
  const cancelAt = billing?.cancelAt;
  const renewalAt = billing?.renewalAt;
  const expectedPaymentAt = !failed && renewalAt && renewalAt > now ? renewalAt : undefined;
  const scheduledForRenewal = expectedPaymentAt && scheduled && scheduled.subscriptionId === billing?.subscriptionId &&
    scheduled.effectiveAt <= expectedPaymentAt ? scheduled : undefined;
  const nextPaymentCents = scheduledForRenewal?.contributionCents ?? billing?.contributionCents;
  const furtherPayment = cancelAt && expectedPaymentAt && expectedPaymentAt < cancelAt;
  const noFurtherPayment = cancelAt && renewalAt && renewalAt > now && renewalAt >= cancelAt;
  const refund = cancelAt && current && cancelAt < current.endsAt
    ? unusedContribution(current.amountCents ?? 0, current.startsAt, current.endsAt, cancelAt) : 0;
  const terminationDue = billing?.failedPeriodAt ? unpaidEndsAt(billing.failedPeriodAt) : null;
  const communityOnly = !billingActive && !processing && !current;
  const intervalLabel = billing?.billingInterval === "month" ? (de ? "Monat" : "month") : (de ? "Jahr" : "year");
  const nextPayment = expectedPaymentAt && nextPaymentCents !== undefined
    ? (de ? `Nächste Zahlung: ${contribution(nextPaymentCents, locale)} am ${billingDate(expectedPaymentAt, locale)}.`
      : `Next payment: ${contribution(nextPaymentCents, locale)} on ${billingDate(expectedPaymentAt, locale)}.`)
    : null;
  const secondaryLinkClass = "v6-link action-text inline-flex min-h-11 items-center text-sm";
  const termsLink = <Link href={de ? "/legal?lang=de#terms-membership" : "/legal?lang=en#terms-membership"} className="v6-link inline-flex min-h-11 items-center text-sm">
    {de ? "Bedingungen" : "Terms"}
  </Link>;
  const footer = standalone ? <footer className="flex flex-wrap items-center gap-x-5 gap-y-1">
    {termsLink}
    <ContactUs topic="account" context="membership" email={user.accountEmail} className={secondaryLinkClass} />
    {footerLink}
  </footer> : termsLink;
  if (!available) return (
    <section className="space-y-2" lang={locale}>
      {top}
      <Notification tone="error" announce="off">{de ? "Dein Beitrag konnte nicht geladen werden. Bitte versuche es erneut." : "We couldn’t load your contribution. Please try again."}</Notification>
      {standalone && footer}
    </section>
  );
  const contract = membershipPaymentsEnabled() && !billingPreview && billing?.subscriptionId
    ? await readContractConfirmation(user.id, billing.subscriptionId).catch(() => null) : null;
  const canDeclare = !historyOnly && (billingActive || current?.source === "payment") && billing?.status !== "withdrawn" && !withdrawalPending;
  return (
    <MembershipManagement languageAbove={standalone} details={declarationDetails(user, billing, payments, locale)} locale={locale}>
    <div className={communityOnly ? "space-y-2" : "space-y-3"} lang={locale}>
      {top}
      {!historyOnly && <section className={communityOnly ? "space-y-2" : "space-y-3"}>
        {billingActive && billing && paidCents !== null ? (
          <>
            <section aria-labelledby="membership-summary" className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <h3 id="membership-summary" className="v6-h1 monetary-amount text-petrol">
                  {contribution(paidCents, locale)} <span className="font-sans text-sm font-normal">/ {intervalLabel}</span>
                </h3>
                <LionSeal size={48} />
              </div>
              {cancelAt && <p className="text-sm font-semibold text-petrol">
                {de ? "Aktiv bis" : "Active until"} {billingDate(cancelAt, locale)}
              </p>}
              {!cancelAt && !failed && <p className="text-sm font-semibold text-petrol">{de ? "Mitgliedschaft aktiv" : "Membership active"}</p>}
              {failed && <p className="text-sm font-semibold text-petrol">{de ? "Zahlung offen" : "Payment due"}</p>}
              {withdrawalPending ? <Notification announce="off" title={de ? "Widerruf eingegangen" : "Withdrawal received"}>
                {de ? "Eine gegebenenfalls fällige Erstattung bearbeiten wir nach den gesetzlichen Vorgaben." : "We’ll process any refund due under statutory rules."}
              </Notification> : cancelAt ? <>
                <p className="text-sm text-ink-muted">
                  {de ? "Die automatische Verlängerung ist ausgeschaltet." : "Auto-renewal is off."}
                  {" "}{furtherPayment ? nextPayment : !failed && noFurtherPayment
                    ? (de ? "Es ist keine weitere Zahlung vorgesehen." : "No further payment is scheduled.")
                    : null}
                </p>
                {!failed && <p className="text-sm text-ink-muted">
                  {de ? "Du kannst bis zum Vertragsende weiter veröffentlichen."
                    : "You can keep publishing until your membership ends."}
                </p>}
                {furtherPayment && <p className="text-sm text-ink-muted">
                  {de ? "Ungenutzte vorausbezahlte Tage werden nach Vertragsende erstattet."
                    : "Unused prepaid days will be refunded after your membership ends."}
                </p>}
                {refund > 0 && <p className="text-sm text-ink-muted">
                  {de ? "Voraussichtliche Erstattung" : "Expected refund"} · {contribution(refund, locale)}.
                </p>}
              </> : nextPayment && <p className="text-sm text-ink-muted">{nextPayment}</p>}
            </section>
            {failed && <Notification tone="action" announce="off">{freePosting
              ? (de ? "Deine Verlängerungszahlung ist offen. " : "Your renewal payment is outstanding. ") + (freePostingText(locale, now) ?? "")
              : grace ? (de ? `Deine Verlängerungszahlung ist offen. Neue Beiträge brauchen eine bestätigte Zahlung. Für bestehende Beiträge gilt die siebentägige Übergangsfrist.` : `Your renewal payment is outstanding. New posts require a confirmed payment. Existing eligible posts have a seven-day grace period.`)
                : (de ? "Neue Beiträge sind pausiert. Geschützte Startbeiträge bleiben sichtbar." : "New publishing is paused. Protected launch posts stay visible.")}</Notification>}
            {failed && terminationDue && <p>{de ? "Ohne Zahlung endet die Mitgliedschaft am" : "If unpaid, membership ends on"} {billingDate(terminationDue, locale)}.</p>}
            {failed && billing.failedInvoiceId && !billingPreview && <a className="v6-link action-text inline-flex min-h-11 items-center" href={`/api/membership/recover?${new URLSearchParams({ invoice: billing.failedInvoiceId, lang: locale })}`}>
              {de ? "Offene Rechnung bei Stripe öffnen" : "Open outstanding invoice on Stripe"}
            </a>}
          </>
        ) : processing ? (
          <Notification action={<Link href={`/membership?lang=${locale}`}>{de ? "Mitgliedschaft ansehen" : "Check membership status"}</Link>}>
            {copy.processing}
          </Notification>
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
            <h3 className="v6-h2 text-petrol">{de ? "Jeder Beitrag zählt." : "Every contribution counts."}</h3>
            <p className="text-sm text-ink-muted">{de ? "Dein Beitrag hilft uns, SimbaCasa unabhängig, fair und zugänglich zu halten." : "Your contribution helps us keep SimbaCasa independent, fair and accessible."}</p>
            {billing?.status === "withdrawn" && <Notification announce="off">{de ? "Deine zahlende Mitgliedschaft wurde widerrufen." : "Your paid membership was withdrawn."}</Notification>}
            {billing?.status === "canceled" && <Notification announce="off">{de ? "Deine zahlende Mitgliedschaft ist beendet. Dein verifizierter Community-Zugang bleibt bestehen." : "Your paid membership has ended. Your verified community access continues."}</Notification>}
            {grace && billing?.status !== "withdrawn" && <p className="text-sm text-ink-muted">
              {de ? "Berechtigte bezahlte Beiträge bleiben sichtbar bis" : "Eligible paid posts stay visible until"} {billingDate(graceEndsAt, locale)}.
            </p>}
            {freePosting && standalone && <Notification tone="action" announce="off" title={de ? "Unsere kostenlose Startphase" : "Our free launch"}>
              {freePostingText(locale, now)}{" "}
              {de ? "Ob du uns von Anfang an unterstützt, entscheidest du."
                : "Supporting us from the beginning is entirely optional."}
            </Notification>}
            <p className="text-sm text-ink-muted">{de ? "Jahresmitgliedschaft zum Veröffentlichen ab 20 € / Jahr." : "Annual publishing membership from €20 / year."}</p>
            {!contributionLocked && <Link href={`/membership?lang=${locale}#choose-contribution`} className="btn btn-primary min-h-11">{de ? "Wähle deinen Beitrag ›" : "Choose your contribution ›"}</Link>}
          </>
        ) : (
          <h2 className="v6-h2 text-petrol">{de ? "Einrichtung läuft" : "Setup in progress"}</h2>
        )}
      </section>}
      {(current || grace || checkout === "returned") && <ReturnToPublishingDraft german={de} ownerId={user.id}
        paid={Boolean(current?.source === "payment")} canResume={Boolean(current || grace)} checkoutReturned={checkout === "returned"} />}
      {/* Cancelling and withdrawing stay in plain sight, never inside something that opens, and apart from each other. German law asks for both. */}
      <div className={`flex flex-col items-start empty:hidden ${historyOnly ? "" : "border-y border-line-strong py-2"}`}>
        {!historyOnly && billingActive && billing && paidCents !== null && membershipPaymentsEnabled() && <ManageMembership interval={billing.billingInterval} locale={locale} cents={paidCents} paidCents={paidCents}
          renewalAt={renewalAt?.toISOString() ?? null}
          canReactivate={Boolean(!withdrawalPending && cancelAt && cancelAt > now && billing.status !== "unpaid" && (billing.customerId || billingPreview))}
          canAdjust={!withdrawalPending && !cancelAt && !failed && Boolean(expectedPaymentAt)} preview={billingPreview} hasPaymentHistory={paidHistory.length > 0} />}
        {canDeclare && !cancelAt && <MembershipDeclarationLink de={de} className={membershipLinkClass}>
          {de ? "Mitgliedschaft kündigen" : "Cancel Membership"}
        </MembershipDeclarationLink>}
        {(paidHistory.length > 0 || contract || (billingActive && billing)) && <MembershipView name="payments" label={de ? "Zahlungen und Unterlagen" : "Payments and documents"}>
          <div className="space-y-3">
          {billingActive && billing && <dl className="space-y-3">
            <MembershipFact label={de ? "Rechnungs-E-Mail" : "Billing email"} value={billing.email} />
            {billing.startsAt && <MembershipFact label={de ? "Zahlende Mitgliedschaft seit" : "Paid membership started"} value={billingDate(billing.startsAt, locale)} />}
            {scheduled && scheduled.subscriptionId === billing.subscriptionId && !scheduledForRenewal && !cancelAt && (
              <MembershipFact label={de ? "Geplanter Beitrag" : "Scheduled contribution"}
                value={`${contribution(scheduled.contributionCents, locale)} · ${billingDate(scheduled.effectiveAt, locale)}`} />
            )}
          </dl>}
          {paidHistory.length > 0 && <ul className="divide-y divide-line">
            {paidHistory.map((payment) => (
              <li key={payment.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 py-3">
                <time dateTime={payment.createdAt.toISOString()} className="text-sm text-ink-muted">
                  {billingDate(payment.createdAt, locale)}
                </time>
                <span className="text-sm text-ink-muted">{de ? "Bezahlt" : "Paid"}</span>
                {payment.amountCents !== null && (
                  <span className="shrink-0 font-semibold tabular-nums monetary-amount text-petrol">
                    {contribution(payment.amountCents, locale)}
                  </span>
                )}
                {!billingPreview && hasDownloadableInvoice(payment.externalRef) && (
                  <><a className="v6-link text-sm" href={`/api/membership/invoices/${payment.id}`}>{de ? "Rechnung als PDF" : "Download invoice PDF"}</a>{" · "}<a className="v6-link text-sm" href={`/api/membership/invoices/${payment.id}?original=1`}>{de ? "Original bei Stripe" : "Original Stripe invoice"}</a></>
                )}
              </li>
            ))}
          </ul>}
          {withdrawals.map(withdrawal => (
            <p key={withdrawal.id} className="border-t border-line py-3 text-sm">
              <a className="v6-link" href={`/api/membership/declarations/${withdrawal.id}`}>
                {de ? "Widerruf als PDF speichern" : "Download withdrawal declaration PDF"}
              </a>
              {" · "}{billingDate(withdrawal.effectiveAt, locale)}
            </p>
          ))}
          {billingContact && (
            <p className="border-t border-line py-3 text-sm text-ink-muted">
              Need an invoice with your personal or company billing details?{" "}
              <a className="v6-link" href={`mailto:${billingContact}`}>Contact us.</a>
            </p>
          )}
          {contract && <a className={secondaryLinkClass} href="/api/membership/contract">
            {de ? "Vertragsbestätigung speichern" : "Download contract confirmation"}
          </a>}
          {billingActive && taxNote && <p className="text-sm text-ink-muted">{taxNote}</p>}
          </div>
        </MembershipView>}
        {canDeclare && <MembershipDeclarationLink withdraw de={de} className={`${membershipLinkClass} !font-bold`}>
          {de ? "Vertrag widerrufen" : "Withdraw from Contract"}
        </MembershipDeclarationLink>}
      </div>
      {!historyOnly && footer}
    </div>
    </MembershipManagement>
  );
}


function MembershipFact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="mt-1 break-words font-medium">{value}</dd>
    </div>
  );
}
