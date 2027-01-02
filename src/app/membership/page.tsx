import { ContactUs } from "@/components/contact-us";
import { LegalLanguageSelector } from "@/components/legal-language-selector";
import { Notification } from "@/components/v6/notification";
import { MembershipCelebration } from "@/components/v6/membership-celebration";
import Link from "next/link";
import { noticeGlobeApplicationAction, noticeGlobeCityApplication } from "@/lib/noticeglobe-application";
import Image from "next/image";
import { RecurringMembershipCheckout } from "@/components/recurring-membership-checkout";
import { membershipPaymentsEnabled } from "@/lib/membership-contract";
import { membershipCopy, membershipLocale } from "@/lib/membership-copy";
import { redirect } from "next/navigation";
import { readContractConfirmation } from "@/lib/membership-contract-email";
import { syncBillingEmail } from "@/lib/membership-renewal";
import { awaitingFirstPayment, loadPersonalMembership, personalMembership } from "@/lib/personal-membership";
import { PersonalMembership } from "@/components/personal-membership";
import { MembershipConfirming } from "@/components/membership-confirming";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { ReturnToPublishingDraft } from "@/components/return-to-publishing-draft";
import { supportPreviewEnabled } from "@/lib/support-preview";
import { freePostingText, lastFreeDay } from "@/lib/launch-copy";
import { ANNUAL_CONTRIBUTION_EUROS, recurringContributionCents } from "@/lib/membership-contribution";
import { MembershipIntroduction, joiningQuestion } from "@/components/membership-introduction";
import { needsApplicationInvitation, onboardingReady } from "@/lib/onboarding-progress";
import { MembershipPicker } from "@/components/membership-picker";
import { HistoryBack } from "@/components/v6/history-back";
import { formatDay, todayInBerlin } from "@/lib/dates";
import { publishingNow } from "@/lib/publishing-rights";
import { currentUser } from "@/lib/session";
import { isStripeConfigured } from "@/lib/stripe-membership";

export const metadata = { title: "Membership · SimbaCasa", robots: { index: false } };
export const dynamic = "force-dynamic";

const membershipDetails = {
  en: [
    ["What happens to posts published during the free launch?", "Posts published during the free launch remain free for as long as they remain active and eligible."],
    ["Which changes to a post need a Roaring Membership?", "Once paid publishing starts, you need an active Roaring Membership to relist a post or make major changes such as adding photos or changing dates. Eligible posts from the free launch can still be edited for free, unless you change the city, choose a later end date or remove the end date."],
    ["Does paying more give me more benefits?", "No. All three contribution options include the same membership benefits. How much you contribute is up to you."],
    ["Where does my contribution go?", "Your contribution helps us run and improve SimbaCasa, look after our community and keep home sharing fair and accessible."],
    ["Can I change my contribution?", "Of course. You can change your contribution in your membership settings. The new amount takes effect at your next renewal."],
    ["Can I cancel my membership?", "Yes. You can cancel through your membership settings. Your membership remains active until the end of your paid period and won't renew."],
    ["What happens to my posts when my membership ends?", "Eligible paid posts remain visible for another seven days. Afterwards, they're hidden but kept saved for you. You can still edit eligible posts during those seven days, and eligible posts can go live again when you renew your membership.\nPosts protected by our free-launch conditions remain visible while eligible, and your verified community access continues."],
  ],
  de: [
    ["Was passiert mit Beiträgen aus der kostenlosen Startphase?", "Beiträge aus der kostenlosen Startphase bleiben kostenlos, solange sie aktiv sind und die üblichen Voraussetzungen erfüllen."],
    ["Für welche Änderungen brauche ich eine Roaring Membership?", "Sobald das Veröffentlichen kostenpflichtig wird, brauchst du eine aktive Roaring Membership, um einen Beitrag erneut zu veröffentlichen oder größere Änderungen vorzunehmen, etwa bei Fotos oder Terminen. Beiträge aus der kostenlosen Startphase kannst du weiterhin kostenlos bearbeiten, solange sie die üblichen Voraussetzungen erfüllen, außer du änderst die Stadt, wählst ein späteres Enddatum oder entfernst das Enddatum."],
    ["Habe ich mehr Vorteile, wenn ich mehr zahle?", "Nein. Alle drei Beiträge bieten dieselben Vorteile. Wie viel du beiträgst, entscheidest du."],
    ["Wofür wird mein Beitrag verwendet?", "Dein Beitrag hilft uns, SimbaCasa zu betreiben und weiterzuentwickeln, uns um die Community zu kümmern und das Teilen von Wohnraum fair und zugänglich zu halten."],
    ["Kann ich meinen Beitrag ändern?", "Klar. Du kannst deinen Beitrag in den Einstellungen deiner Mitgliedschaft ändern. Der neue Betrag gilt ab der nächsten Verlängerung."],
    ["Kann ich meine Mitgliedschaft kündigen?", "Ja. Du kannst in den Einstellungen deiner Mitgliedschaft kündigen. Sie bleibt bis zum Ende des bezahlten Zeitraums aktiv und verlängert sich danach nicht."],
    ["Was passiert mit meinen Beiträgen, wenn meine Mitgliedschaft endet?", "Berechtigte Beiträge aus der bezahlten Mitgliedschaft bleiben noch sieben Tage sichtbar. Danach werden sie ausgeblendet und bleiben für dich gespeichert. Du kannst berechtigte Beiträge in diesen sieben Tagen weiter bearbeiten. Wenn du deine Mitgliedschaft erneuerst, können sie wieder online gehen.\nGeschützte Beiträge aus der kostenlosen Startphase bleiben sichtbar, solange sie die üblichen Voraussetzungen erfüllen. Dein Zugang zur verifizierten Community bleibt bestehen."],
  ],
};

/** Only useful once someone has a post or a yearly membership. */
const memberQuestions = new Set([
  "Which changes to a post need a Roaring Membership?",
  "Can I change my contribution?",
  "What happens to my posts when my membership ends?",
]);

export default async function MembershipPage({ searchParams }: { searchParams: Promise<{ checkout?: string; billing?: string; recover?: string; paid?: string; amount?: string; interval?: string; option?: string; lang?: string }> }) {
  const [user, { checkout, billing: portal, recover, paid, amount, interval, option, lang }] = await Promise.all([currentUser(), searchParams]);
  const viewer = user && !user.isBanned ? user : null;
  const locale = membershipLocale(lang);
  const de = locale === "de";
  const lastFree = lastFreeDay(locale, publishingNow());
  const invoice = typeof recover === "string" && /^in_[A-Za-z0-9_]+$/.test(recover) ? recover : null;
  if (!viewer && !user && (invoice || checkout === "returned" || portal === "returned")) {
    const resume = new URLSearchParams({ lang: locale });
    if (invoice) resume.set("recover", invoice);
    if (checkout === "returned") resume.set("checkout", checkout);
    if (portal === "returned") resume.set("billing", portal);
    redirect(`/sign-in?${new URLSearchParams({ next: `/membership?${resume}` })}`);
  }
  const recurring = membershipPaymentsEnabled();
  const copy = membershipCopy[locale];
  const taxNote = de ? "Alle Beträge enthalten die jeweils geltende Mehrwertsteuer." : "All amounts include applicable VAT.";
  const annualAmount = interval !== "month" ? recurringContributionCents(amount, "year", option) : null;
  let membership = viewer ? await loadPersonalMembership(viewer.id) : null;
  if (portal === "returned" && viewer && membership?.billing?.customerId) {
    await syncBillingEmail(membership.billing.customerId).catch(() => undefined);
    membership = await loadPersonalMembership(viewer.id);
  }
  const { billing, payments, available } = membership ?? { billing: null, payments: [], available: true };
  if (invoice && billing?.failedInvoiceId === invoice && ["past_due", "unpaid"].includes(billing.status)) {
    redirect(`/api/membership/recover?${new URLSearchParams({ invoice, lang: locale })}`);
  }
  const now = new Date();
  const paidTerm = checkout === "returned" && billing?.status === "active" && billing.subscriptionId
    ? payments.find(payment => payment.source === "payment" && payment.amountCents && payment.amountCents > 0
      && payment.externalRef?.startsWith(`renewal:${billing.subscriptionId}:`)
      && payment.startsAt <= now && payment.endsAt > now)
    : null;
  if (viewer && paidTerm) {
    const confirmationLocale = billing?.locale ?? locale;
    const contract = await readContractConfirmation(viewer.id, billing?.subscriptionId ?? undefined);
    return <div data-focused-screen data-onboarding-payment className="onboarding-centred mx-auto w-full max-w-[42rem]">
      <MembershipCelebration onboarding locale={confirmationLocale} periodEnd={paidTerm.endsAt} cents={paidTerm.amountCents}
        renewalAt={!billing?.cancelAt && billing?.renewalAt && billing.renewalAt > now ? billing.renewalAt : null} />
      <div className="px-4 pb-6">
        {contract && <a className="v6-link action-text inline-flex min-h-11 items-center" href="/api/membership/contract">
          {confirmationLocale === "de" ? "Vertragsbestätigung speichern" : "Download contract confirmation"}
        </a>}
        <ReturnToPublishingDraft german={confirmationLocale === "de"} ownerId={viewer.id} paid canResume checkoutReturned />
      </div>
    </div>;
  }
  if (viewer && checkout === "returned" && awaitingFirstPayment(billing, payments, now)) {
    return <MembershipConfirming locale={locale} email={viewer.accountEmail} />;
  }
  const justPaid = viewer && paid && isStripeConfigured()
    ? payments.find(period => period.externalRef === paid && period.endsAt > now) : null;
  if (justPaid) {
    return <div data-onboarding-payment className="onboarding-centred mx-auto w-full max-w-[42rem]">
      <MembershipCelebration onboarding locale={locale} periodEnd={justPaid.endsAt} cents={justPaid.amountCents} />
    </div>;
  }
  const { current, paidHistory } = personalMembership(billing, payments, now);
  const hasSubscription = billing?.subscriptionId && !["canceled", "incomplete_expired", "withdrawn"].includes(billing.status);
  const endsAt = !hasSubscription && !current ? payments.find(period => period.endsAt > now)?.endsAt : null;
  if (viewer && (!available || hasSubscription || current || endsAt)) {
    const checkoutReturned = checkout === "returned";
    const title = de ? "Deine Mitgliedschaft" : "Your membership";
    return <div data-onboarding-payment={checkoutReturned || undefined}
      className={checkoutReturned ? "onboarding-panel onboarding-centred" : "mx-auto my-6 w-[calc(100%-1.5rem)] max-w-lg border border-petrol-deep bg-background shadow-[3px_3px_0_color-mix(in_srgb,var(--color-petrol-deep)_26%,transparent)]"}>
      {checkoutReturned ? <div className="flex flex-wrap items-start justify-between gap-2">
        <h1 className="v6-h1">{title}</h1>
        <LegalLanguageSelector locale={locale} />
      </div> : <WindowTitleBar label={<h1>{title}</h1>} action={<LegalLanguageSelector locale={locale} titleBar />} />}
      <div className={checkoutReturned ? "mt-3 space-y-3" : "space-y-3 p-4 sm:p-5"}>
        <PersonalMembership user={viewer} billing={billing} payments={payments} available={available}
          locale={locale} checkout={checkout} standalone contributionLocked={Boolean(endsAt)}
          top={<>
            <HistoryBack fallback="/profile">{de ? "Zurück" : "Back"}</HistoryBack>
            {endsAt && <Notification>{de ? "Veröffentlichen möglich bis" : "Publishing access until"} {formatDay(todayInBerlin(endsAt))}.</Notification>}
          </>}
          footerLink={supportPreviewEnabled() && <Link href={`/profile/support?lang=${locale}&from=membership`} className="v6-link action-text inline-flex min-h-11 items-center text-sm">
            {de ? "SimbaCasa unterstützen" : "Support SimbaCasa"}
          </Link>} />
      </div>
    </div>;
  }
  if (!viewer || !onboardingReady(viewer)) {
    // Joining is always in English. An explicit language also keeps a saved German choice from adding itself again.
    if (de) redirect("/membership?lang=en");
    return <MembershipIntroduction signedIn={Boolean(user)}
      needsInvitation={!user || (!user.isBanned && needsApplicationInvitation(user))}
      action={noticeGlobeApplicationAction(viewer, "en") && noticeGlobeCityApplication(viewer, "en", null)}
      freePosting={freePostingText("en", now)} taxNote={taxNote}
      details={<>
        <MembershipDetails locale="en" items={[joiningQuestion, ...membershipDetails.en.filter(([question]) => !memberQuestions.has(question))]} />
        <GivingPromise />
      </>} />;
  }
  const expired = paidHistory.length > 0 || billing?.status === "canceled";
  const pendingCheckout = billing?.status === "pending" && Boolean(billing.checkoutId);
  const freePosting = freePostingText(locale, now);

  return (
    <div data-onboarding-payment data-payment-step className="onboarding-panel" lang={locale}>
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <HistoryBack fallback="/">{de ? "Zurück" : "Back"}</HistoryBack>
        <LegalLanguageSelector locale={locale} />
      </div>

      <header className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 sm:mt-8 sm:gap-x-8">
        <div className="min-w-0">
          <h1 className="v6-display text-balance text-petrol">{copy.title}</h1>
          <p className="mt-2 max-w-prose text-pretty leading-relaxed text-ink-muted">
            {de ? "Mit deinem Beitrag hilfst du uns, SimbaCasa unabhängig, fair und für alle zugänglich zu halten."
              : "Your contribution helps us keep SimbaCasa independent, fair and accessible to everyone."}
          </p>
        </div>
        <Image src="/brand/membership/contribution-jar.webp" width={512} height={512} alt=""
          sizes="(max-width: 639px) 72px, 160px" className="h-auto w-[72px] sm:w-40" loading="eager" />
      </header>

      <section lang={locale} aria-labelledby="membership-annual" className="mt-4 sm:mt-8">
        <h2 id="membership-annual" className="v6-h2 text-[1.375rem] text-petrol sm:text-2xl">
          {de ? "Wähle deinen Roar." : "Choose your roar."}
        </h2>
        <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-soft">
          {de ? "Alle drei Optionen bieten dieselben Vorteile. Wähle den Beitrag, der für dich passt."
            : "All three options include the same membership benefits. Choose the contribution that feels right for you."}
        </p>
        {expired && <Notification className="mt-3">{billing?.status === "withdrawn"
          ? (de ? "Deine zahlende Mitgliedschaft wurde widerrufen." : "Your paid membership was withdrawn.")
          : (de ? "Deine zahlende Mitgliedschaft ist beendet. Wähle einen Beitrag, um sie zu erneuern."
            : "Your paid membership has ended. Choose a contribution to renew.")}</Notification>}
        {freePosting && <Notification className="mt-3">{freePosting}{de ? " Bis dahin ist die Jahresmitgliedschaft freiwillig. Dein Jahr beginnt am Tag der Zahlung."
          : " Until then, the yearly membership is voluntary. Your year starts on the day you pay."}</Notification>}
        {pendingCheckout && <Notification className="mt-3">
          {de ? "Es gibt einen begonnenen Zahlungsvorgang. Du kannst unten zur Zahlung zurückkehren."
            : "You’ve started a payment. You can return to checkout below."}
        </Notification>}
        <div id="choose-contribution" className="scroll-mt-4" />
        {recurring ? (
          <div className="mt-3 sm:mt-5">
            <RecurringMembershipCheckout editorial
              locale={locale} amount={annualAmount === null ? (pendingCheckout && billing?.billingInterval === "year" ? billing.contributionCents / 100 : ANNUAL_CONTRIBUTION_EUROS.mighty) : annualAmount / 100} initialOption={annualAmount !== null && option === "custom" ? "custom" : undefined} ownerId={viewer.id} taxNote={taxNote} />
          </div>
        ) : (
          <>
            <div className="mt-3 sm:mt-5"><MembershipPicker editorial locale={locale} taxNote={taxNote} /></div>
            <p className="mt-2 text-sm text-ink-muted">{de ? "Mitgliedschaftszahlungen sind noch nicht verfügbar." : "Membership payments aren’t open yet."}</p>
          </>
        )}
        <p className="mt-4 max-w-prose text-sm text-ink-muted">
          {!recurring && (de ? "Die Jahresmitgliedschaft verlängert sich automatisch bis zur Kündigung. " : "Annual membership renews automatically until you cancel. ")}
          {de ? "Nach einer Kündigung kannst du bis zum Ende des bezahlten Zeitraums weiter veröffentlichen."
            : "If you cancel, you keep publishing access through the paid period."}
        </p>
        {!recurring && <Link className="v6-link mt-1 inline-flex min-h-11 items-center text-sm" href={de ? "/legal?lang=de#terms-membership" : "/legal?lang=en#terms-membership"}>
          {de ? "Mitgliedschaft und Zahlungen" : "Membership and payment terms"}
        </Link>}
      </section>

      {paidHistory.length > 0 && <div className="mt-6">
        <PersonalMembership user={viewer} billing={billing} payments={payments} locale={locale} historyOnly />
      </div>}

      <div className="mt-7 space-y-7 sm:mt-8 sm:space-y-8">
        <section aria-labelledby="membership-community">
          <h2 id="membership-community" className="v6-h2 text-[1.375rem] text-petrol sm:text-2xl">{de ? "Teil der Community sein" : "Being part of the community."}</h2>
          <div className="mt-2 max-w-prose space-y-2 text-sm leading-relaxed text-ink-soft">
            <p>{de ? "Als verifiziertes Mitglied von SimbaCasa kannst du nach einem Zuhause suchen, mit anderen Mitgliedern in Kontakt treten und Freunde einladen. Dafür brauchst du keine Jahresmitgliedschaft."
              : "Once you're a verified member of SimbaCasa, you can explore homes, connect with other members and invite friends without an annual membership."}</p>
            <p>{de ? "Mit einer Roaring Membership kannst du eigene Angebote und Gesuche veröffentlichen."
              : "A Roaring Membership allows you to publish your own home offers and searches."}
            {de ? " Außerdem kannst du Suchalarme einschalten: Wir schreiben dir per E-Mail oder Telegram, wenn ein neues Zuhause zu deinem Gesuch passt."
              : " It also includes search alerts: we email or message you on Telegram when a new home matches your search."}</p>
          </div>
        </section>

        {lastFree && <section aria-labelledby="membership-launch">
          <h2 id="membership-launch" className="v6-h2 text-[1.375rem] text-petrol sm:text-2xl">
            {de ? "Eine Kleinigkeit zum Start." : "A little something to get us started."}
          </h2>
          <div className="mt-2 max-w-prose space-y-2 text-sm leading-relaxed text-ink-soft">
            <p>{de ? `Bis zum ${lastFree} kannst du Wohnangebote und Gesuche ohne Roaring Membership veröffentlichen.`
              : `Until ${lastFree}, you can publish home offers and searches without a Roaring Membership.`}</p>
            <p>{de ? "Beiträge aus dieser Zeit bleiben kostenlos, solange sie aktiv sind und die üblichen Voraussetzungen erfüllen."
              : "Any posts published during this time remain free for as long as they remain active and eligible."}</p>
            <p>{de ? "Suchalarme gehören von Anfang an zur Roaring Membership."
              : "Search alerts are part of the Roaring Membership from day one."}</p>
          </div>
        </section>}

        <section aria-labelledby="membership-hardship">
          <h2 id="membership-hardship" className="v6-h2 text-[1.375rem] text-petrol sm:text-2xl">{de ? "Geld sollte kein Hindernis sein." : "Money shouldn't stand in the way."}</h2>
          <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-soft">
            {de ? "Wenn du dir eine Roaring Membership nicht leisten kannst, melde dich bei uns. Wir schauen gemeinsam, was möglich ist."
              : "If you can't afford a Roaring Membership, get in touch with us. We'll see what we can do, together."}
          </p>
          <ContactUs topic="account" context="membership" label={de ? "Kontakt aufnehmen" : "Get in touch"}
            className="v6-link action-text inline-flex min-h-11 items-center text-sm" />
        </section>

        <MembershipDetails locale={locale} items={membershipDetails[locale]} />
        {!de && <GivingPromise />}
      </div>
    </div>
  );
}

function MembershipDetails({ locale, items }: { locale: "en" | "de"; items: string[][] }) {
  return <section aria-labelledby="membership-details" className="text-left">
    <h2 id="membership-details" className="v6-h2 text-[1.375rem] text-petrol sm:text-2xl">{locale === "de" ? "Gut zu wissen." : "Good to know."}</h2>
    <div className="mt-3">
      {items.map(([title, copy]) => (
        <details key={title} className="group border-b border-line">
          <summary className="flex min-h-12 w-full cursor-pointer list-none items-center justify-between gap-3 py-2.5 text-base font-medium text-petrol underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
            {title}
            <span aria-hidden="true" className="shrink-0 font-retro text-xl"><span className="group-open:hidden">+</span><span className="hidden group-open:inline">−</span></span>
          </summary>
          <div className="mb-3 max-w-prose space-y-2 text-[0.9375rem] leading-relaxed text-ink-muted">
            {copy.split("\n").map(paragraph => <p key={paragraph}>{paragraph}</p>)}
          </div>
        </details>
      ))}
    </div>
  </section>;
}

function GivingPromise() {
  return <p className="max-w-prose text-sm leading-relaxed text-ink-muted">
    In every year SimbaCasa makes a profit, we give 10% of it to initiatives that help people find a home.
    {" "}<Link className="v6-link" href="/about#giving">Read our promise</Link>
  </p>;
}
