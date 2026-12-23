import { LegalLanguageSelector } from "@/components/legal-language-selector";
import { Notification } from "@/components/v6/notification";
import { MembershipCelebration } from "@/components/v6/membership-celebration";
import { onboardingReady } from "@/lib/onboarding-progress";
import Link from "next/link";
import Image from "next/image";
import { RecurringMembershipCheckout } from "@/components/recurring-membership-checkout";
import { membershipPaymentsEnabled } from "@/lib/membership-contract";
import { membershipCopy, membershipLocale } from "@/lib/membership-copy";
import { billingFor, membershipHistory } from "@/lib/membership-renewal";
import { ANNUAL_CONTRIBUTION_EUROS, recurringContributionCents } from "@/lib/membership-contribution";
import { MembershipPicker } from "@/components/membership-picker";
import { HistoryBack } from "@/components/v6/history-back";
import { formatDay, todayInBerlin } from "@/lib/dates";
import { chargingHasStarted, publishingNow } from "@/lib/publishing-rights";
import { currentUser } from "@/lib/session";
import { isStripeConfigured, membershipEnd } from "@/lib/stripe-membership";

export const metadata = { title: "Membership · SimbaCasa", robots: { index: false } };
export const dynamic = "force-dynamic";

const membershipDetails = {
  en: [
    ["What happens to posts published during the free launch?", "Posts published during the free launch remain free for as long as they remain active and eligible."],
    ["Which changes to a post need a Roaring Membership?", "Once paid publishing starts, you need an active Roaring Membership to relist a post or make major changes such as adding photos or changing dates. Eligible posts from the free launch can still be maintained and edited for free."],
    ["Does paying more give me more benefits?", "No. All three contribution options include the same membership benefits. How much you contribute is up to you."],
    ["Where does my contribution go?", "Your contribution helps us run and improve SimbaCasa, look after our community and keep home sharing fair and accessible."],
    ["Can I change my contribution?", "Of course. You can change your contribution in your membership settings. The new amount takes effect at your next renewal."],
    ["Can I cancel my membership?", "Yes. You can cancel through your membership settings. Your membership remains active until the end of your paid period and won't renew."],
    ["What happens to my posts when my membership ends?", "Eligible paid posts remain visible for another seven days. Afterwards, they're hidden but kept saved for you. You can still edit eligible posts during those seven days, and eligible posts can go live again when you renew your membership.\nPosts protected by our free-launch conditions remain visible while eligible, and your verified community access continues."],
  ],
  de: [
    ["Was passiert mit Beiträgen aus der kostenlosen Startphase?", "Beiträge aus der kostenlosen Startphase bleiben kostenlos, solange sie aktiv sind und die üblichen Voraussetzungen erfüllen."],
    ["Für welche Änderungen brauche ich eine Roaring Membership?", "Sobald das Veröffentlichen kostenpflichtig wird, brauchst du eine aktive Roaring Membership, um einen Beitrag erneut zu veröffentlichen oder größere Änderungen vorzunehmen, etwa bei Fotos oder Terminen. Beiträge aus der kostenlosen Startphase kannst du weiterhin kostenlos pflegen und bearbeiten, solange sie die üblichen Voraussetzungen erfüllen."],
    ["Habe ich mehr Vorteile, wenn ich mehr zahle?", "Nein. Alle drei Beiträge bieten dieselben Vorteile. Wie viel du beiträgst, entscheidest du."],
    ["Wofür wird mein Beitrag verwendet?", "Dein Beitrag hilft uns, SimbaCasa zu betreiben und weiterzuentwickeln, uns um die Community zu kümmern und das Teilen von Wohnraum fair und zugänglich zu halten."],
    ["Kann ich meinen Beitrag ändern?", "Klar. Du kannst deinen Beitrag in den Einstellungen deiner Mitgliedschaft ändern. Der neue Betrag gilt ab der nächsten Verlängerung."],
    ["Kann ich meine Mitgliedschaft kündigen?", "Ja. Du kannst in den Einstellungen deiner Mitgliedschaft kündigen. Sie bleibt bis zum Ende des bezahlten Zeitraums aktiv und verlängert sich danach nicht."],
    ["Was passiert mit meinen Beiträgen, wenn meine Mitgliedschaft endet?", "Berechtigte Beiträge aus der bezahlten Mitgliedschaft bleiben noch sieben Tage sichtbar. Danach werden sie ausgeblendet und bleiben für dich gespeichert. Du kannst berechtigte Beiträge in diesen sieben Tagen weiter bearbeiten. Wenn du deine Mitgliedschaft erneuerst, können sie wieder online gehen.\nGeschützte Beiträge aus der kostenlosen Startphase bleiben sichtbar, solange sie die üblichen Voraussetzungen erfüllen. Dein Zugang zur verifizierten Community bleibt bestehen."],
  ],
};

export default async function MembershipPage({ searchParams }: { searchParams: Promise<{ paid?: string; amount?: string; interval?: string; option?: string; lang?: string }> }) {
  const launchEnded = chargingHasStarted(publishingNow());
  const [viewer, { paid, amount, interval, option, lang }] = await Promise.all([currentUser(), searchParams]);
  const annualAmount = interval !== "month" ? recurringContributionCents(amount, "year", option) : null;
  const recurring = membershipPaymentsEnabled();
  const locale = membershipLocale(lang);
  const de = locale === "de";
  const taxNote = de ? "Alle Beträge enthalten die jeweils geltende Mehrwertsteuer." : "All amounts include applicable VAT.";
  const copy = membershipCopy[locale];
  const billing = recurring && viewer ? await billingFor(viewer.id) : null;
  const payments = isStripeConfigured();
  const hasSubscription = billing?.subscriptionId && !["canceled", "incomplete_expired", "withdrawn"].includes(billing.status);
  // The return view only reads previously confirmed payment records.
  const justPaid = viewer && paid && payments ? (await membershipHistory(viewer.id)).find(period => period.externalRef === paid)?.endsAt ?? null : null;
  const endsAt = viewer ? justPaid ?? await membershipEnd(viewer.id) : null;
  const until = endsAt && formatDay(todayInBerlin(endsAt));
  const checkoutState = !viewer ? "visitor" : onboardingReady(viewer) ? "ready" : "joining";
  const showCheckoutConsent = recurring && checkoutState === "ready" && !hasSubscription && !until;
  if (viewer && justPaid && justPaid > new Date()) {
    const payment = (await membershipHistory(viewer.id)).find(term => term.source === "payment" && term.externalRef === paid);
    return <div className="mx-auto max-w-xl px-5 py-6 sm:py-10">
      <MembershipCelebration locale={locale} periodEnd={justPaid} cents={payment?.amountCents} />
    </div>;
  }

  return (
    <div className="mx-auto max-w-4xl px-5 pt-4 pb-8 sm:px-8 sm:pt-6" lang={locale}>
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <HistoryBack fallback="/" />
        <LegalLanguageSelector locale={locale} />
      </div>

      <header className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 sm:mt-8 sm:gap-x-8">
        <div className="min-w-0">
          <h1 className="v6-display text-balance text-petrol">{copy.title}</h1>
          <p className="mt-2 max-w-prose text-pretty leading-relaxed text-ink-muted">
            {de ? "Mit deinem Beitrag hilfst du uns, SimbaCasa unabhängig, fair und für alle zugänglich zu halten."
              : "Your contribution helps us keep SimbaCasa independent, fair and accessible to everyone."}
          </p>
        </div>
        <Image src="/brand/membership/contribution-jar.webp" width={512} height={512} alt=""
          sizes="(max-width: 639px) 96px, 160px" className="h-auto w-24 sm:w-40" loading="eager" />
      </header>

      <section lang={locale} aria-labelledby="membership-annual" className="mt-7 sm:mt-8">
        <h2 id="membership-annual" className="v6-h2 text-[1.375rem] text-petrol sm:text-2xl">
          {de ? "Wähle deinen Roar." : "Choose your roar."}
        </h2>
        {!hasSubscription && !until && <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-soft">
          {de ? "Alle drei Optionen bieten dieselben Vorteile. Wähle den Beitrag, der für dich passt."
            : "All three options include the same membership benefits. Choose the contribution that feels right for you."}
        </p>}
        {until && (
          <Notification tone={justPaid ? "success" : "info"} className="mt-5">
            {justPaid && (de ? "Danke! " : "Thank you! ")}
            {de ? "Deine Mitgliedschaft läuft bis zum" : "Your membership runs until"} <strong>{until}</strong>.
          </Notification>
        )}
        <div id="choose-contribution" className="scroll-mt-4" />
        {hasSubscription || until ? (
          <Link href={`/profile/membership?lang=${locale}`} className="btn btn-primary mt-5">{membershipCopy[locale].manage}</Link>
        ) : recurring ? (
          <div className="mt-5">
            <RecurringMembershipCheckout editorial state={checkoutState}
              locale={locale} amount={annualAmount === null ? ANNUAL_CONTRIBUTION_EUROS.mighty : annualAmount / 100} initialOption={annualAmount !== null && option === "custom" ? "custom" : undefined} ownerId={viewer?.id} taxNote={taxNote} />
          </div>
        ) : (
          <>
            <div className="mt-5"><MembershipPicker editorial locale={locale} taxNote={taxNote} /></div>
            <p className="mt-2 text-sm text-ink-muted">{de ? "Mitgliedschaftszahlungen sind noch nicht verfügbar." : "Membership payments aren’t open yet."}</p>
          </>
        )}
        <p className="mt-4 max-w-prose text-sm text-ink-muted">
          {!showCheckoutConsent && (de ? "Die Jahresmitgliedschaft verlängert sich automatisch bis zur Kündigung. " : "Annual membership renews automatically until you cancel. ")}
          {de ? "Nach einer Kündigung kannst du bis zum Ende des bezahlten Zeitraums weiter veröffentlichen."
            : "If you cancel, you keep publishing access through the paid period."}
        </p>
        {!showCheckoutConsent && <Link className="v6-link mt-1 inline-flex min-h-11 items-center text-sm" href={de ? "/legal?lang=de#terms-membership" : "/legal?lang=en#terms-membership"}>
          {de ? "Mitgliedschaft und Zahlungen" : "Membership and payment terms"}
        </Link>}
      </section>

      <div className="mt-7 space-y-7 sm:mt-8 sm:space-y-8">
        <section aria-labelledby="membership-community">
          <h2 id="membership-community" className="v6-h2 text-petrol">{de ? "Teil der Community sein" : "Being part of the pride."}</h2>
          <div className="mt-2 max-w-prose space-y-2 text-sm leading-relaxed text-ink-soft">
            <p>{de ? "Als verifiziertes Mitglied von SimbaCasa kannst du nach einem Zuhause suchen, mit anderen Mitgliedern in Kontakt treten und Freunde einladen. Dafür brauchst du keine Jahresmitgliedschaft."
              : "Once you're a verified member of SimbaCasa, you can explore homes, connect with other members and invite friends without an annual membership."}</p>
            <p>{de ? "Zum Beitritt schlagen wir einen einmaligen Beitrag von 5 € vor. Du kannst kostenlos beitreten oder einen ganzen Eurobetrag ab 1 € wählen."
              : "When joining the community, we suggest a one-time contribution of €5. You can join for free or choose a whole-euro contribution of €1 or more."}</p>
            <p>{de ? "Mit einer Roaring Membership kannst du eigene Angebote und Gesuche veröffentlichen."
              : "A Roaring Membership allows you to publish your own home offers and searches."}
            {de ? " Außerdem kannst du Suchalarme einschalten: Wir schreiben dir per E-Mail oder Telegram, wenn ein neues Zuhause zu deinem Gesuch passt."
              : " It also includes search alerts: we email or message you on Telegram when a new home matches your search."}</p>
          </div>
        </section>

        {!launchEnded && <section aria-labelledby="membership-launch">
          <h2 id="membership-launch" className="v6-h2 text-petrol">
            {de ? "Eine Kleinigkeit zum Start." : "A little something to get us started."}
          </h2>
          <div className="mt-2 max-w-prose space-y-2 text-sm leading-relaxed text-ink-soft">
            <p>{de ? "In unseren ersten sechs Wochen kannst du Wohnangebote und Gesuche ohne Roaring Membership veröffentlichen."
              : "For our first six weeks, you can publish home offers and searches without a Roaring Membership."}</p>
            <p>{de ? "Beiträge aus dieser Zeit bleiben kostenlos, solange sie aktiv sind und die üblichen Voraussetzungen erfüllen."
              : "Any posts published during this time remain free for as long as they remain active and eligible."}</p>
            <p>{de ? "Suchalarme gehören von Anfang an zur Roaring Membership."
              : "Search alerts are part of the Roaring Membership from day one."}</p>
          </div>
        </section>}

        <section aria-labelledby="membership-hardship" className="bg-[#f3e7c7] pt-4 pr-4 pb-1 sm:pt-5 sm:pr-5">
          <h2 id="membership-hardship" className="v6-h2 text-petrol">{de ? "Geld sollte kein Hindernis sein." : "Money shouldn't stand in the way."}</h2>
          <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-soft">
            {de ? "Wenn du dir eine Roaring Membership nicht leisten kannst, melde dich bei uns. Wir schauen gemeinsam, was möglich ist."
              : "If you can't afford a Roaring Membership, get in touch with us. We'll see what we can do, together."}
          </p>
          <Link className="v6-link inline-flex min-h-11 items-center text-sm" href={`/membership/support?lang=${locale}`}>
            {de ? "Kontakt aufnehmen" : "Get in touch"}
          </Link>
        </section>

        <section aria-labelledby="membership-details" className="text-left">
          <h2 id="membership-details" className="v6-h2">{de ? "Gut zu wissen." : "Good to know."}</h2>
          <div className="mt-3">
            {membershipDetails[locale].map(([title, copy]) => (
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
        </section>
      </div>
    </div>
  );
}
