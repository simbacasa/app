import { inFreeLaunch } from "@/lib/community-activation-policy";
import { Notification } from "@/components/v6/notification";
import { MembershipCelebration } from "@/components/v6/membership-celebration";
import { onboardingReady } from "@/lib/onboarding-progress";
import Link from "next/link";
import { RecurringMembershipCheckout } from "@/components/recurring-membership-checkout";
import { renewalTestEnabled } from "@/lib/membership-contract";
import { membershipCopy, membershipLocale } from "@/lib/membership-copy";
import { billingFor, membershipHistory } from "@/lib/membership-renewal";
import { ANNUAL_CONTRIBUTION_EUROS, recurringContributionCents } from "@/lib/membership-contribution";
import { MembershipPicker } from "@/components/membership-picker";
import { HistoryBack } from "@/components/v6/history-back";
import { LionSeal } from "@/components/v6/lion-seal";
import { formatDay, todayInBerlin } from "@/lib/dates";
import { chargingHasStarted, chargingStartDay } from "@/lib/publishing-rights";
import { currentUser } from "@/lib/session";
import { isStripeConfigured, membershipEnd } from "@/lib/stripe-membership";

export const metadata = { title: "Membership · SimbaCasa", robots: { index: false } };
export const dynamic = "force-dynamic";

const membershipDetails = {
  en: [
    ["What can I do for free?", "Applying and browsing are free. After approval, the one-time €7 contribution activates your verified profile, unless you qualify for the launch waiver. Eligible applications submitted before the launch cutoff keep the waiver even if approved later. Once activated, you can browse, contact members and invite friends without a publishing membership."],
    ["When do I need a membership?", "Posting offers and searches is free for the first six weeks after launch. After launch you need an active membership to publish or relist an offer or search, or make major changes such as adding photos or changing dates. You can still edit eligible posts during the seven-day grace period. Protected launch posts stay free to maintain and edit while eligible."],
    ["Does paying more give me more benefits?", "No. Everyone has the same publishing rights and benefits. Higher contributions are entirely voluntary."],
    ["What does my contribution support?", "It helps us maintain SimbaCasa, look after the community and keep home sharing fair and accessible."],
    ["What if I can't afford the membership?", "Get in touch with the SimbaCasa team. We review requests privately and individually."],
    ["Can I change my contribution?", "Yes. Change your contribution in Manage membership. The new amount applies at your next renewal, without changing your current paid period."],
    ["How do I cancel?", "You can cancel in Manage membership. Your paid membership stays active until the end of the current paid period and then stops renewing."],
    ["What happens to my posts if I cancel?", "Eligible paid posts stay visible for seven days after the paid period ends. Then we hide them and keep them saved. Eligible posts can go live again after reactivation. Protected launch posts stay live while eligible, and your verified community access continues."],
  ],
  de: [
    ["Was kann ich kostenlos tun?", "Die Bewerbung und das Stöbern sind kostenlos. Nach der Zusage schaltest du dein verifiziertes Profil mit dem einmaligen Beitrittsbeitrag von 7 € frei, sofern der Beitrag nicht entfällt. Bei berechtigten Bewerbungen, die vor Ende der Startphase eingehen, entfällt der Beitrag auch bei einer späteren Zusage. Nach der Aktivierung kannst du ohne Mitgliedschaft zum Veröffentlichen stöbern, andere Mitglieder kontaktieren und Freunde einladen."],
    ["Wann brauche ich eine Mitgliedschaft?", "In den ersten sechs Wochen nach dem Start sind Angebote und Gesuche kostenlos. Danach brauchst du eine aktive Mitgliedschaft, um Angebote oder Gesuche neu oder erneut zu veröffentlichen oder größere Änderungen vorzunehmen, etwa bei Fotos oder Terminen. Berechtigte Beiträge kannst du während der siebentägigen Übergangsfrist weiter bearbeiten. Geschützte Startbeiträge kannst du kostenlos pflegen und bearbeiten, solange sie die üblichen Voraussetzungen erfüllen."],
    ["Habe ich mehr Vorteile, wenn ich mehr zahle?", "Nein. Alle haben dieselben Vorteile und Möglichkeiten zum Veröffentlichen. Höhere Beiträge sind freiwillig."],
    ["Was unterstützt mein Beitrag?", "Dein Beitrag hilft uns, SimbaCasa zu betreiben, die Community zu betreuen und das Teilen von Wohnraum fair und zugänglich zu halten."],
    ["Was, wenn ich mir die Mitgliedschaft nicht leisten kann?", "Melde dich bei uns. Wir besprechen deine Anfrage vertraulich und individuell."],
    ["Kann ich meinen Beitrag ändern?", "Ja. Ändere deinen Beitrag unter „Mitgliedschaft verwalten“. Der neue Betrag gilt ab der nächsten Verlängerung. Der bezahlte Zeitraum bleibt unverändert."],
    ["Wie kündige ich meine Mitgliedschaft?", "Du kannst unter „Mitgliedschaft verwalten“ kündigen. Deine bezahlte Mitgliedschaft läuft bis zum Ende des bezahlten Zeitraums und wird dann nicht verlängert."],
    ["Was passiert nach der Kündigung mit meinen Beiträgen?", "Berechtigte kostenpflichtige Beiträge bleiben nach Ablauf des bezahlten Zeitraums sieben Tage sichtbar. Danach werden sie ausgeblendet und bleiben gespeichert. Nach der Reaktivierung können berechtigte Beiträge wieder online gehen. Geschützte Beiträge aus der Startphase bleiben sichtbar, solange sie die üblichen Voraussetzungen erfüllen. Dein verifizierter Community-Zugang bleibt bestehen."],
  ],
};

export default async function MembershipPage({ searchParams }: { searchParams: Promise<{ paid?: string; amount?: string; interval?: string; option?: string; lang?: string }> }) {
  const startDay = chargingStartDay();
  const freePosting = inFreeLaunch(new Date(), "publishing");
  const [viewer, { paid, amount, interval, option, lang }] = await Promise.all([currentUser(), searchParams]);
  const recurring = renewalTestEnabled();
  const locale = membershipLocale(lang);
  const de = locale === "de";
  const taxNote = de ? "Alle Beträge enthalten die jeweils geltende Mehrwertsteuer." : "All amounts include applicable VAT.";
  const copy = membershipCopy[locale];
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
    <div className="mx-auto max-w-4xl px-5 pt-4 pb-8 sm:px-8 sm:pt-6" lang={locale}>
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <HistoryBack fallback="/" />
        <Link className="v6-link inline-flex min-h-11 items-center font-retro text-lg" href={`/membership?${new URLSearchParams({ ...(amount ? { amount } : {}), ...(interval === "year" ? { interval } : {}), ...(option === "custom" ? { option } : {}), lang: de ? "en" : "de" })}`}>{copy.language}</Link>
      </div>

      <header className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 sm:mt-8 sm:gap-x-8">
        <h1 className="v6-display col-start-1 row-start-1 text-balance text-petrol">{copy.title}</h1>
        <div className="col-span-2 row-start-2 min-w-0 sm:col-span-1">
          <p className="v6-h2 text-pretty text-petrol">
            {de ? "Ein bisschen von allen, ein besserer Ort für alle." : "A little from everyone, a better place for all."}
          </p>
          <p className="mt-2 max-w-prose text-pretty leading-relaxed text-ink-muted">
            {de ? "Dein Beitrag hilft uns, SimbaCasa unabhängig, fair und zugänglich zu halten."
              : "Your contribution helps us keep SimbaCasa independent, fair and accessible."}
          </p>
        </div>
        <LionSeal size={104} className="col-start-2 row-start-1 !size-10 sm:row-span-2 sm:!size-20 lg:!size-[6.5rem]" />
      </header>

      <section aria-labelledby="membership-annual" className="mt-7 sm:mt-8">
        <h2 id="membership-annual" className="v6-h2 text-[1.375rem] text-petrol sm:text-2xl">{de ? "Wähle, was zu dir passt." : "Choose what works for you."}</h2>
        <div className="mt-2 max-w-prose space-y-2 text-sm leading-relaxed text-ink-soft">
          <p>{de ? "Sobald dein Konto verifiziert und aktiviert ist, kannst du nach einem Zuhause suchen, Mitglieder kontaktieren und Freunde einladen. Eine bezahlte Mitgliedschaft brauchst du dafür nicht."
            : "Once your account is verified and activated, you can browse homes, contact members and invite friends without a paid membership."}</p>
          <p>{de ? "Nach unserer sechswöchigen kostenlosen Startphase brauchst du eine Jahresmitgliedschaft, um neue Angebote oder Gesuche zu veröffentlichen."
            : "After our six-week free launch, you need an annual membership to publish new offers or searches."}</p>
        </div>
        <div className="mt-3 max-w-prose space-y-1 text-sm leading-snug text-ink-muted">
          <p>{de ? "Für die Kontoaktivierung fällt einmalig ein separater Beitrittsbeitrag von 7 € an. Für berechtigte Bewerbungen aus der Startphase entfällt er."
            : "Account activation has a separate, one-time €7 joining contribution, waived for eligible launch applicants."}</p>
          {freePosting && <p>{de
            ? `Ein Jahresbeitrag ist während der Startphase freiwillig und beginnt nur, wenn du ihn selbst auswählst.${startDay !== null ? ` Für neue Beiträge brauchst du ab dem ${formatDay(startDay, locale)} eine Jahresmitgliedschaft.` : ""}`
            : `An annual contribution is optional during launch and begins only if you choose it.${startDay !== null ? ` New posts require an annual membership from ${formatDay(startDay, locale)}.` : ""}`}</p>}
        </div>
        {until && (
          <Notification tone={justPaid ? "success" : "info"} className="mt-5">
            {justPaid && (de ? "Danke! " : "Thank you! ")}
            {de ? "Deine Mitgliedschaft läuft bis zum" : "Your membership runs until"} <strong>{until}</strong>.
          </Notification>
        )}
        <div id="choose-contribution" className="scroll-mt-4" />
        {hasSubscription || until ? (
          <Link href={`/profile/membership?lang=${locale}`} className="btn btn-primary mt-5">{copy.manage}</Link>
        ) : recurring ? (
          <div className="mt-5">
            <RecurringMembershipCheckout state={checkoutState}
              locale={locale} amount={interval !== "month" && recurringContributionCents(amount, "year") !== null ? Number(amount) : ANNUAL_CONTRIBUTION_EUROS.happy} initialOption={option === "custom" ? "custom" : undefined} ownerId={viewer?.id} taxNote={taxNote} />
          </div>
        ) : (
          <>
            <div className="mt-5"><MembershipPicker locale={locale} taxNote={taxNote} /></div>
            <p className="mt-2 text-sm text-ink-muted">{de ? "Mitgliedschaftszahlungen sind noch nicht verfügbar." : "Membership payments aren’t open yet."}</p>
          </>
        )}
        <p className="mt-4 max-w-prose text-sm text-ink-muted">
          {!showCheckoutConsent && (de ? "Die Jahresmitgliedschaft verlängert sich automatisch bis zur Kündigung. " : "Annual membership renews automatically until you cancel. ")}
          {de ? "Nach einer Kündigung kannst du bis zum Ende des bezahlten Zeitraums weiter veröffentlichen."
            : "If you cancel, you keep publishing access through the paid period."}
        </p>
        {!showCheckoutConsent && <Link className="v6-link mt-1 inline-flex min-h-11 items-center text-sm" href={de ? "/terms#mitgliedschaft" : "/terms#membership"}>
          {de ? "Mitgliedschaft und Zahlungen" : "Membership and payment terms"}
        </Link>}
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
          {membershipDetails[locale].map(([title, copy]) => (
            <details key={title} className="group border-b border-line">
              <summary className="flex min-h-12 w-full cursor-pointer list-none items-center justify-between gap-3 py-2.5 text-base font-medium text-petrol underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
                {title}
                <span aria-hidden="true" className="shrink-0 font-retro text-xl"><span className="group-open:hidden">+</span><span className="hidden group-open:inline">−</span></span>
              </summary>
              <p className="mb-3 text-[0.9375rem] leading-relaxed text-ink-muted">{copy}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
