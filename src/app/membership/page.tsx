import { LegalLanguageSelector } from "@/components/legal-language-selector";
import { generalInterfaceLanguage } from "@/lib/interface-language";
import { inFreeLaunch } from "@/lib/community-activation-policy";
import { Notification } from "@/components/v6/notification";
import { MembershipCelebration } from "@/components/v6/membership-celebration";
import { onboardingReady } from "@/lib/onboarding-progress";
import Link from "next/link";
import { RecurringMembershipCheckout } from "@/components/recurring-membership-checkout";
import { membershipPaymentsEnabled } from "@/lib/membership-contract";
import { membershipCopy, membershipLocale } from "@/lib/membership-copy";
import { billingFor, membershipHistory } from "@/lib/membership-renewal";
import { ANNUAL_CONTRIBUTION_EUROS, recurringContributionCents } from "@/lib/membership-contribution";
import { MembershipPicker } from "@/components/membership-picker";
import { HistoryBack } from "@/components/v6/history-back";
import { LionSeal } from "@/components/v6/lion-seal";
import { formatDay, todayInBerlin } from "@/lib/dates";
import { chargingStartDay } from "@/lib/publishing-rights";
import { currentUser } from "@/lib/session";
import { isStripeConfigured, membershipEnd } from "@/lib/stripe-membership";

export const metadata = { title: "Membership · SimbaCasa", robots: { index: false } };
export const dynamic = "force-dynamic";

const membershipDetails = {
  en: [
    ["What can I do without an annual membership?", "Applying and browsing are free. Once your verified account is activated, you can explore homes, contact members and invite friends."],
    ["When do I need a Roaring Membership?", "Publishing is free during our first six weeks. Afterwards, you'll need an active membership to publish new offers or searches, relist them or make major changes such as adding photos or changing dates.\nPosts published during the free launch remain free to maintain and edit for as long as they remain eligible. The seven-day grace period also applies to eligible paid posts."],
    ["Does paying more give me more benefits?", "No. All three contribution options include the same membership benefits. How much you contribute is up to you."],
    ["Where does my contribution go?", "Your contribution helps us run and improve SimbaCasa, look after our community and keep home sharing fair and accessible."],
    ["What if I can't afford the membership?", "Get in touch with us. We'll look at your situation together, privately and individually."],
    ["Can I change my contribution?", "Of course. You can change your contribution in your membership settings. The new amount takes effect at your next renewal."],
    ["Can I cancel my membership?", "Yes. You can cancel through your membership settings. Your membership remains active until the end of your paid period and won't renew."],
    ["What happens to my posts when my membership ends?", "Eligible paid posts remain visible for another seven days. Afterwards, they're hidden but kept saved for you. You can still edit eligible posts during those seven days, and eligible posts can go live again when you renew your membership.\nPosts protected by our free-launch conditions remain visible while eligible, and your verified community access continues."],
  ],
  de: [
    ["Was kann ich ohne Jahresmitgliedschaft tun?", "Die Bewerbung und das Stöbern sind kostenlos. Sobald dein verifiziertes Konto aktiviert ist, kannst du nach einem Zuhause suchen, Mitglieder kontaktieren und Freunde einladen."],
    ["Wann brauche ich eine Roaring Membership?", "In den ersten sechs Wochen kannst du kostenlos veröffentlichen. Danach brauchst du eine aktive Mitgliedschaft, um Angebote oder Gesuche neu oder erneut zu veröffentlichen oder größere Änderungen vorzunehmen, etwa bei Fotos oder Terminen.\nBeiträge aus der kostenlosen Startphase kannst du weiterhin kostenlos pflegen und bearbeiten, solange sie die üblichen Voraussetzungen erfüllen. Für berechtigte Beiträge aus der bezahlten Mitgliedschaft gilt die siebentägige Übergangsfrist."],
    ["Habe ich mehr Vorteile, wenn ich mehr zahle?", "Nein. Alle drei Beiträge bieten dieselben Vorteile. Wie viel du beiträgst, entscheidest du."],
    ["Wofür wird mein Beitrag verwendet?", "Dein Beitrag hilft uns, SimbaCasa zu betreiben und weiterzuentwickeln, uns um die Community zu kümmern und das Teilen von Wohnraum fair und zugänglich zu halten."],
    ["Was, wenn ich mir die Mitgliedschaft nicht leisten kann?", "Melde dich bei uns. Wir schauen uns deine Situation gemeinsam mit dir an, vertraulich und individuell."],
    ["Kann ich meinen Beitrag ändern?", "Klar. Du kannst deinen Beitrag in den Einstellungen deiner Mitgliedschaft ändern. Der neue Betrag gilt ab der nächsten Verlängerung."],
    ["Kann ich meine Mitgliedschaft kündigen?", "Ja. Du kannst in den Einstellungen deiner Mitgliedschaft kündigen. Sie bleibt bis zum Ende des bezahlten Zeitraums aktiv und verlängert sich danach nicht."],
    ["Was passiert mit meinen Beiträgen, wenn meine Mitgliedschaft endet?", "Berechtigte Beiträge aus der bezahlten Mitgliedschaft bleiben noch sieben Tage sichtbar. Danach werden sie ausgeblendet und bleiben für dich gespeichert. Du kannst berechtigte Beiträge in diesen sieben Tagen weiter bearbeiten. Wenn du deine Mitgliedschaft erneuerst, können sie wieder online gehen.\nGeschützte Beiträge aus der kostenlosen Startphase bleiben sichtbar, solange sie die üblichen Voraussetzungen erfüllen. Dein Zugang zur verifizierten Community bleibt bestehen."],
  ],
};

export default async function MembershipPage({ searchParams }: { searchParams: Promise<{ paid?: string; amount?: string; interval?: string; option?: string; lang?: string }> }) {
  const startDay = chargingStartDay();
  const freePosting = inFreeLaunch(new Date(), "publishing");
  const [viewer, { paid, amount, interval, option, lang }] = await Promise.all([currentUser(), searchParams]);
  const annualAmount = interval !== "month" ? recurringContributionCents(amount, "year", option) : null;
  const recurring = membershipPaymentsEnabled();
  const locale = membershipLocale(lang);
  const uiLocale = generalInterfaceLanguage();
  const de = uiLocale === "de";
  const contractualGerman = locale === "de";
  const taxNote = contractualGerman ? "Alle Beträge enthalten die jeweils geltende Mehrwertsteuer." : "All amounts include applicable VAT.";
  const copy = membershipCopy[uiLocale];
  const billing = recurring && viewer ? await billingFor(viewer.id) : null;
  const payments = isStripeConfigured() && /^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY ?? "");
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
    <div className="mx-auto max-w-4xl px-5 pt-4 pb-8 sm:px-8 sm:pt-6" lang={uiLocale}>
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <HistoryBack fallback="/" />
        <LegalLanguageSelector locale={locale} />
      </div>

      <header className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 sm:mt-8 sm:gap-x-8">
        <h1 className="v6-display col-start-1 row-start-1 text-balance text-petrol">{copy.title}</h1>
        <div className="col-span-2 row-start-2 min-w-0 sm:col-span-1">
          <p className="v6-h2 text-pretty text-petrol">
            {de ? "Ein bisschen von allen, ein besserer Ort für alle." : "A little from everyone, a better place for all."}
          </p>
          <p className="mt-2 max-w-prose text-pretty leading-relaxed text-ink-muted">
            {de ? "Mit deinem Beitrag hilfst du uns, SimbaCasa unabhängig, fair und zugänglich zu halten und eine Community aufzubauen, in der wir einander vertrauen können."
              : "Your contribution helps us keep SimbaCasa independent, fair and accessible, while growing a community built on trust."}
          </p>
        </div>
        <LionSeal size={104} className="col-start-2 row-start-1 !size-10 sm:row-span-2 sm:!size-20 lg:!size-[6.5rem]" />
      </header>

      <section lang={locale} aria-labelledby="membership-annual" className="mt-7 sm:mt-8">
        <h2 id="membership-annual" className="v6-h2 text-[1.375rem] text-petrol sm:text-2xl">
          {contractualGerman ? "Wähle deinen Roar." : "Choose your roar."}
        </h2>
        {until && (
          <Notification tone={justPaid ? "success" : "info"} className="mt-5">
            {justPaid && (contractualGerman ? "Danke! " : "Thank you! ")}
            {contractualGerman ? "Deine Mitgliedschaft läuft bis zum" : "Your membership runs until"} <strong>{until}</strong>.
          </Notification>
        )}
        <div id="choose-contribution" className="scroll-mt-4" />
        {hasSubscription || until ? (
          <Link href={`/profile/membership?lang=${locale}`} className="btn btn-primary mt-5">{membershipCopy[locale].manage}</Link>
        ) : recurring ? (
          <div className="mt-5">
            <RecurringMembershipCheckout state={checkoutState}
              locale={locale} amount={annualAmount === null ? ANNUAL_CONTRIBUTION_EUROS.mighty : annualAmount / 100} initialOption={annualAmount !== null && option === "custom" ? "custom" : undefined} ownerId={viewer?.id} taxNote={taxNote} />
          </div>
        ) : (
          <>
            <div className="mt-5"><MembershipPicker locale={locale} taxNote={taxNote} /></div>
            <p className="mt-2 text-sm text-ink-muted">{contractualGerman ? "Mitgliedschaftszahlungen sind noch nicht verfügbar." : "Membership payments aren’t open yet."}</p>
          </>
        )}
        <p className="mt-4 max-w-prose text-sm text-ink-muted">
          {!showCheckoutConsent && (contractualGerman ? "Die Jahresmitgliedschaft verlängert sich automatisch bis zur Kündigung. " : "Annual membership renews automatically until you cancel. ")}
          {contractualGerman ? "Nach einer Kündigung kannst du bis zum Ende des bezahlten Zeitraums weiter veröffentlichen."
            : "If you cancel, you keep publishing access through the paid period."}
        </p>
        {!showCheckoutConsent && <Link className="v6-link mt-1 inline-flex min-h-11 items-center text-sm" href={contractualGerman ? "/legal?lang=de#terms-membership" : "/legal?lang=en#terms-membership"}>
          {contractualGerman ? "Mitgliedschaft und Zahlungen" : "Membership and payment terms"}
        </Link>}
      </section>

      <section aria-labelledby="membership-community" className="mt-8 max-w-prose border-t border-line pt-5">
        <h2 id="membership-community" className="v6-h2 text-petrol">{de ? "Teil der Community sein" : "Being part of the pride"}</h2>
        <div className="mt-2 space-y-2 text-sm leading-relaxed text-ink-soft">
          <p>{de ? "Sobald dein Konto aktiviert ist, kannst du nach einem Zuhause suchen, Mitglieder kontaktieren und Freunde einladen. Eine Jahresmitgliedschaft brauchst du dafür nicht."
            : "Once your account is activated, you can explore homes, connect with members and invite friends without an annual membership."}</p>
          <p>{de ? "Mit einer Roaring Membership kannst du eigene Angebote und Gesuche veröffentlichen."
            : "A Roaring Membership lets you publish your own home offers and searches."}</p>
          <p>{de ? "Für die Aktivierung deines verifizierten Kontos schlagen wir einen einmaligen Beitrag von 5 € vor. Du kannst auch weniger geben, bis 0 €."
            : "To activate your verified account, we suggest a one-time contribution of €5. You're welcome to give less, even nothing."}</p>
        </div>

        <h3 className="v6-h2 mt-5 text-petrol">{de ? "Unser Geschenk zum Start" : "Our launch gift"}</h3>
        <div className="mt-2 space-y-2 text-sm leading-relaxed text-ink-soft">
          <p>{de ? "In den ersten sechs Wochen ist das Veröffentlichen kostenlos. Für berechtigte Bewerbungen aus der Startphase entfällt auch der Beitrittsbeitrag."
            : "During our first six weeks, publishing is free. We're also waiving the joining contribution for eligible launch applicants."}</p>
          <p>{de ? "Wenn deine Bewerbung die Voraussetzungen erfüllt und vor Ende der Startphase eingeht, entfällt der Beitrag auch bei einer späteren Zusage."
            : "If you qualify and submit your application before the cutoff, the waiver still applies if you're approved later."}</p>
          {freePosting && startDay !== null && <p>{de ? `Für neue Beiträge brauchst du ab dem ${formatDay(startDay, locale)} eine Jahresmitgliedschaft.`
            : `New posts require an annual membership from ${formatDay(startDay, locale)}.`}</p>}
        </div>
      </section>

      <section aria-labelledby="membership-hardship" className="mt-8 max-w-prose border-t border-line pt-5">
        <h2 id="membership-hardship" className="v6-h2 text-petrol">{de ? "Geld sollte kein Hindernis sein." : "Money shouldn't stand in the way."}</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          {de ? "Wenn du dir die Mitgliedschaft nicht leisten kannst, melde dich bei uns. Wir schauen, was wir tun können. Vielleicht bitten wir dich um einen Nachweis zu deiner finanziellen Situation."
            : "If you can't afford the membership, please reach out to us. We'll see what we can do. We may ask for proof of your financial situation."}
        </p>
        <Link className="v6-link inline-flex min-h-11 items-center text-sm" href={`/membership/support?lang=${locale}`}>
          {de ? "Kontakt aufnehmen" : "Get in touch"}
        </Link>
      </section>

      <section aria-labelledby="membership-details" className="mt-6 max-w-prose sm:mt-9">
        <h2 id="membership-details" className="v6-h2">{de ? "Gut zu wissen." : "Good to know."}</h2>
        <div className="mt-3">
          {membershipDetails[uiLocale].map(([title, copy]) => (
            <details key={title} className="group border-b border-line">
              <summary className="flex min-h-12 w-full cursor-pointer list-none items-center justify-between gap-3 py-2.5 text-base font-medium text-petrol underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
                {title}
                <span aria-hidden="true" className="shrink-0 font-retro text-xl"><span className="group-open:hidden">+</span><span className="hidden group-open:inline">−</span></span>
              </summary>
              <div className="mb-3 space-y-2 text-[0.9375rem] leading-relaxed text-ink-muted">
                {copy.split("\n").map(paragraph => <p key={paragraph}>{paragraph}</p>)}
              </div>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
