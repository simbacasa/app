import { inFreeLaunch } from "@/lib/community-activation-policy";
import { Notification } from "@/components/v6/notification";
import { MembershipCelebration } from "@/components/v6/membership-celebration";
import { membershipTaxNote } from "@/lib/membership-tax";
import { onboardingReady } from "@/lib/onboarding-progress";
import Link from "next/link";
import { RecurringMembershipCheckout } from "@/components/recurring-membership-checkout";
import { renewalTestEnabled } from "@/lib/membership-contract";
import { membershipCopy, membershipLocale } from "@/lib/membership-copy";
import { billingFor, membershipHistory } from "@/lib/membership-renewal";
import { DEFAULT_MONTHLY_CENTS, monthlyContributionCents } from "@/lib/membership-contribution";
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
    ["What can I do for free?", "Applying and browsing are free. After approval, the one-time €7 contribution activates your verified profile, unless you qualify for the launch waiver. Contacting members does not require a recurring membership."],
    ["When do I need a membership?", "Posting offers and searches is free for the first six weeks after launch. After that, you need an active membership to post, relist or make substantial edits such as changing dates or photos. Confirming availability, lowering a price or budget and making small factual corrections stay free."],
    ["Do all contributions offer the same benefits?", "Yes. Monthly, annual and higher contributions give you the same membership and posting access."],
    ["What does my contribution support?", "It helps us maintain SimbaCasa, look after the community and keep home sharing fair and accessible."],
    ["Can I change my contribution?", "Yes. Change your amount in Manage membership. The new amount takes effect at your next renewal, with no charge or adjustment for the current period."],
    ["How do I cancel my membership?", "You can cancel in Manage membership. Your paid membership stays active until the end of the current paid period and then stops renewing."],
    ["What happens to my posts when I cancel?", "Eligible paid posts stay visible for seven days after the paid period ends. Protected launch posts keep their entitlement. You can still browse, contact members and take posts down."],
  ],
  de: [
    ["Was kann ich kostenlos tun?", "Die Bewerbung und das Stöbern sind kostenlos. Nach der Zusage schaltest du dein verifiziertes Profil mit dem einmaligen Beitrittsbeitrag von 7 € frei, sofern der Beitrag nicht in der Startphase entfällt. Um Mitglieder zu kontaktieren, brauchst du keine laufende Mitgliedschaft."],
    ["Wann brauche ich eine Mitgliedschaft?", "In den ersten sechs Wochen nach dem Start sind Angebote und Gesuche kostenlos. Danach brauchst du eine aktive Mitgliedschaft für neue Beiträge, wesentliche Änderungen, neue Zeiträume oder Fotos und erneutes Einstellen. Verfügbarkeit bestätigen, den Preis oder das Budget senken und kleine sachliche Korrekturen bleiben kostenlos."],
    ["Bieten alle Beiträge dieselben Vorteile?", "Ja. Monatsbeiträge, Jahresbeiträge und höhere Beiträge bieten dieselbe Mitgliedschaft und dieselben Möglichkeiten zum Veröffentlichen."],
    ["Was unterstützt mein Beitrag?", "Dein Beitrag hilft uns, SimbaCasa zu betreiben, die Community zu betreuen und das Teilen von Wohnraum fair und zugänglich zu halten."],
    ["Kann ich meinen Beitrag ändern?", "Ja. Ändere deinen Beitrag unter „Mitgliedschaft verwalten“. Der neue Betrag gilt ab der nächsten Verlängerung. Für den laufenden Zeitraum fallen keine zusätzlichen Kosten oder Anpassungen an."],
    ["Wie kündige ich meine Mitgliedschaft?", "Du kannst unter „Mitgliedschaft verwalten“ kündigen. Deine bezahlte Mitgliedschaft läuft bis zum Ende des bezahlten Zeitraums und wird dann nicht verlängert."],
    ["Was passiert nach der Kündigung mit meinen Beiträgen?", "Berechtigte kostenpflichtige Beiträge bleiben nach Ablauf des bezahlten Zeitraums sieben Tage sichtbar. Geschützte Beiträge aus der Startphase behalten ihren Anspruch. Du kannst weiterhin stöbern, Mitglieder kontaktieren und Beiträge entfernen."],
  ],
};

export default async function MembershipPage({ searchParams }: { searchParams: Promise<{ paid?: string; amount?: string; interval?: string; lang?: string }> }) {
  const startDay = chargingStartDay();
  const freePosting = inFreeLaunch(new Date(), "publishing");
  const [viewer, { paid, amount, interval, lang }] = await Promise.all([currentUser(), searchParams]);
  const recurring = renewalTestEnabled();
  const locale = membershipLocale(lang);
  const de = locale === "de";
  const taxNote = membershipTaxNote(locale) ? (de ? "Alle Beträge enthalten die MwSt." : "All amounts include VAT.") : null;
  const copy = membershipCopy[locale];
  const billing = recurring && viewer ? await billingFor(viewer.id) : null;
  const payments = isStripeConfigured() && /^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY ?? "");
  const hasSubscription = billing?.subscriptionId && !["canceled", "incomplete_expired", "withdrawn"].includes(billing.status);
  // The return view only reads previously confirmed payment records.
  const justPaid = viewer && paid && payments ? (await membershipHistory(viewer.id)).find(period => period.externalRef === paid)?.endsAt ?? null : null;
  const endsAt = viewer ? justPaid ?? await membershipEnd(viewer.id) : null;
  const until = endsAt && formatDay(todayInBerlin(endsAt));
  if (viewer && justPaid && justPaid > new Date()) {
    const payment = (await membershipHistory(viewer.id)).find(term => term.source === "payment" && term.externalRef === paid);
    return <div className="mx-auto max-w-xl px-5 py-6 sm:py-10">
      <MembershipCelebration locale={locale} periodEnd={justPaid} cents={payment?.amountCents} />
    </div>;
  }

  return (
    <div className="mx-auto max-w-4xl px-5 pt-4 pb-6 sm:px-8 sm:pt-6" lang={locale}>
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <HistoryBack fallback="/" />
        <Link className="v6-link inline-flex min-h-11 items-center font-retro text-lg" href={`/membership?${new URLSearchParams({ ...(amount ? { amount } : {}), ...(interval === "year" ? { interval } : {}), lang: de ? "en" : "de" })}`}>{copy.language}</Link>
      </div>

      <header className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 sm:mt-8 sm:gap-x-8">
        <h1 className="v6-display col-span-2 text-balance text-petrol sm:col-span-1">{copy.title}</h1>
        <div className="min-w-0">
          <p className="v6-h2 text-pretty text-petrol">
            {de ? "Ein bisschen von allen, ein besserer Ort für alle." : "A little from everyone, a better place for all."}
          </p>
          <p className="mt-2 max-w-prose text-pretty leading-relaxed text-ink-muted">
            {de ? "Dein Beitrag hilft uns, SimbaCasa unabhängig, fair und zugänglich zu halten."
              : "Your contribution helps us keep SimbaCasa independent, fair and accessible."}
          </p>
        </div>
        <LionSeal size={144} className="col-start-2 row-start-2 !size-16 sm:row-span-2 sm:row-start-1 sm:!size-28 lg:!size-36" />
      </header>

      <section aria-labelledby="membership-monthly" className="mt-7 sm:mt-8">
        <h2 id="membership-monthly" className="v6-h2 text-[1.375rem] text-petrol sm:text-2xl">{de ? "Eine Mitgliedschaft. Deine Wahl." : "One membership. Your choice."}</h2>
        <p className="mt-2 max-w-prose text-pretty leading-relaxed text-ink-soft">
          {de ? "Die Bewerbung und das Stöbern sind kostenlos. Mit einer Mitgliedschaft kannst du Beiträge veröffentlichen. Jeder Beitrag bietet dieselben Vorteile."
            : "Applying and browsing are free. Membership unlocks posting, with the same benefits for every contribution."}
        </p>
        {freePosting && (
          <section aria-labelledby="membership-launch" className="mt-5">
            <h3 id="membership-launch" className="v6-h2 text-xl text-petrol">{de ? "Unsere ersten sechs Wochen" : "Our first six weeks"}</h3>
            <p className="mt-1 max-w-prose text-pretty text-sm leading-relaxed text-ink-soft">
              {de ? "Während der Startphase ist das Veröffentlichen kostenlos. Deine Unterstützung von Anfang an ist freiwillig."
                : "Posting is free during our launch. Supporting us from the beginning is entirely optional."}
            </p>
            {startDay !== null && <p className="mt-2 text-sm text-ink-muted">
              {de ? `Ab dem ${formatDay(startDay, locale)} ist zum Veröffentlichen eine Mitgliedschaft erforderlich.`
                : `Paid posting starts on ${formatDay(startDay, locale)}.`}
            </p>}
          </section>
        )}
        <Link className="v6-link mt-2 inline-block text-sm" href={de ? "/terms#mitgliedschaft" : "/terms#membership"}>
          {de ? "Mitgliedschaft und Zahlungen" : "Membership and payment terms"}
        </Link>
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
            <RecurringMembershipCheckout initialInterval={interval === "year" ? "year" : "month"} state={!viewer ? "visitor" : onboardingReady(viewer) ? "ready" : "joining"}
              locale={locale} amount={(monthlyContributionCents(amount) ?? DEFAULT_MONTHLY_CENTS) / 100} ownerId={viewer?.id} taxNote={taxNote} />
          </div>
        ) : (
          <>
            <div className="mt-5"><MembershipPicker locale={locale} taxNote={taxNote} /></div>
            <p className="mt-2 text-sm text-ink-muted">{de ? "Mitgliedschaftszahlungen sind noch nicht verfügbar." : "Membership payments aren’t open yet."}</p>
          </>
        )}
      </section>

      <section aria-labelledby="membership-details" className="mt-6 max-w-prose sm:mt-9">
        <h2 id="membership-details" className="v6-h2">{de ? "Gut zu wissen." : "Good to know."}</h2>
        <div className="mt-3">
          {membershipDetails[locale].map(([title, copy]) => (
            <details key={title}>
              <summary className="min-h-11 cursor-pointer py-2.5 text-base font-medium text-petrol underline-offset-4 marker:text-lg hover:underline">
                {title}
              </summary>
              <p className="mb-2 pl-4 text-[0.9375rem] leading-relaxed text-ink-muted">{copy}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
