import { membershipTaxNote } from "@/lib/membership-tax";
import { onboardingReady } from "@/lib/onboarding-progress";
import Link from "next/link";
import { RecurringMembershipCheckout } from "@/components/recurring-membership-checkout";
import { renewalTestEnabled } from "@/lib/membership-contract";
import { membershipCopy, membershipLocale } from "@/lib/membership-copy";
import { billingFor } from "@/lib/membership-renewal";
import { DEFAULT_MONTHLY_CENTS, monthlyContributionCents } from "@/lib/membership-contribution";
import { MembershipPicker } from "@/components/membership-picker";
import { HistoryBack } from "@/components/v6/history-back";
import { LionSeal } from "@/components/v6/lion-seal";
import { formatDay, todayInBerlin } from "@/lib/dates";
import { chargingHasStarted, chargingStartDay } from "@/lib/publishing-rights";
import { currentUser } from "@/lib/session";
import { isStripeConfigured, membershipEnd, recordReturn } from "@/lib/stripe-membership";

export const metadata = { title: "Membership · SimbaCasa", robots: { index: false } };
export const dynamic = "force-dynamic";

const membershipDetails = {
  en: [
    ["What can I do for free?", "Joining is free. Once your application is approved, you can explore homes and searches and contact other members. You can always mark a post as taken or found or take it down."],
    ["When do I need a membership?", "Posting offers and searches is free for the first six weeks after launch. After that, you need an active membership to post, relist or make substantial edits such as changing dates or photos. Confirming availability, lowering a price or budget and making small factual corrections stay free."],
    ["Do all contributions offer the same benefits?", "Yes. Happy Roar, Mighty Roar and Roar Your Way are different monthly amounts for the same membership and posting access."],
    ["What does my contribution support?", "It helps us maintain SimbaCasa, look after the community and keep home sharing fair and accessible."],
    ["Can I change my contribution?", "Yes. Change your amount in Manage membership. The new amount takes effect at your next monthly renewal, with no charge or adjustment for the current period."],
    ["How do I cancel my membership?", "You can cancel in Manage membership. Your monthly membership stays active until the end of the current paid period and then stops renewing."],
    ["What happens to my posts when I cancel?", "Eligible posts stay live through their posted dates, including those created during the free launch period. Usual availability and confirmation rules still apply. You can keep browsing, contact members once verified and take posts down."],
  ],
  de: [
    ["Was kann ich kostenlos tun?", "Du kannst dich registrieren, Angebote und Gesuche ansehen und nach der Identitätsprüfung andere Mitglieder kontaktieren. Du kannst einen Beitrag jederzeit als vergeben oder gefunden markieren oder ihn entfernen."],
    ["Wann brauche ich eine Mitgliedschaft?", "In den ersten sechs Wochen nach dem Start sind Angebote und Gesuche kostenlos. Danach brauchst du eine aktive Mitgliedschaft für neue Beiträge, wesentliche Änderungen, neue Zeiträume oder Fotos und erneutes Einstellen. Verfügbarkeit bestätigen, den Preis oder das Budget senken und kleine sachliche Korrekturen bleiben kostenlos."],
    ["Bieten alle Beiträge dieselben Vorteile?", "Ja. Happy Roar, Mighty Roar und Roar Your Way sind unterschiedliche Monatsbeiträge für dieselbe Mitgliedschaft und dieselben Möglichkeiten zum Veröffentlichen."],
    ["Was unterstützt mein Beitrag?", "Dein Beitrag hilft uns, SimbaCasa zu betreiben, die Community zu betreuen und das Teilen von Wohnraum fair und zugänglich zu halten."],
    ["Kann ich meinen Beitrag ändern?", "Ja. Ändere deinen Beitrag unter „Mitgliedschaft verwalten“. Der neue Betrag gilt ab der nächsten monatlichen Verlängerung. Für den laufenden Zeitraum fallen keine zusätzlichen Kosten oder Anpassungen an."],
    ["Wie kündige ich meine Mitgliedschaft?", "Du kannst unter „Mitgliedschaft verwalten“ kündigen. Deine Monatsmitgliedschaft läuft bis zum Ende des bezahlten Zeitraums und wird dann nicht verlängert."],
    ["Was passiert nach der Kündigung mit meinen Beiträgen?", "Berechtigte Beiträge bleiben bis zum Ende ihrer angegebenen Laufzeit online. Das gilt auch für Beiträge aus der kostenlosen Startphase. Die üblichen Regeln zur Verfügbarkeit und Bestätigung gelten weiter. Du kannst weiterhin stöbern, nach der Verifizierung andere Mitglieder kontaktieren und Beiträge entfernen."],
  ],
};

export default async function MembershipPage({ searchParams }: { searchParams: Promise<{ paid?: string; amount?: string; lang?: string }> }) {
  const startDay = chargingStartDay();
  const freePosting = !chargingHasStarted(new Date(), startDay);
  const [viewer, { paid, amount, lang }] = await Promise.all([currentUser(), searchParams]);
  const recurring = renewalTestEnabled();
  const locale = membershipLocale(lang);
  const de = locale === "de";
  const taxNote = membershipTaxNote(locale) ? (de ? "Alle Beträge enthalten die MwSt." : "All amounts include VAT.") : null;
  const copy = membershipCopy[locale];
  const billing = recurring && viewer ? await billingFor(viewer.id) : null;
  const payments = isStripeConfigured() && /^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY ?? "");
  const hasSubscription = billing?.subscriptionId && !["canceled", "incomplete_expired", "withdrawn"].includes(billing.status);
  // Back from Stripe: record it now rather than wait for the webhook.
  const justPaid = viewer && paid && payments ? await recordReturn(viewer.id, paid).catch(() => null) : null;
  const endsAt = viewer ? justPaid ?? await membershipEnd(viewer.id) : null;
  const until = endsAt && formatDay(todayInBerlin(endsAt));

  return (
    <div className="mx-auto max-w-4xl px-5 pt-4 pb-6 sm:px-8 sm:pt-6" lang={locale}>
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <HistoryBack fallback="/" />
        <Link className="v6-link inline-flex min-h-11 items-center font-retro text-lg" href={`/membership?${new URLSearchParams({ ...(amount ? { amount } : {}), lang: de ? "en" : "de" })}`}>{copy.language}</Link>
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
          {de ? "Registrieren und Stöbern sind kostenlos. Mit einer Mitgliedschaft kannst du Beiträge veröffentlichen. Jeder Beitrag bietet dieselben Vorteile."
            : "Joining and exploring is free. Membership unlocks posting, with the same benefits for every contribution."}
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
          <p role="status" className="mt-5 border-l-4 border-gold bg-gold-tint px-4 py-3 text-pretty text-ink">
            {justPaid && (de ? "Danke! " : "Thank you! ")}
            {de ? "Deine Mitgliedschaft läuft bis zum" : "Your membership runs until"} <strong>{until}</strong>.
          </p>
        )}
        <div id="choose-contribution" className="scroll-mt-4" />
        {hasSubscription || until ? (
          <Link href={`/profile/membership?lang=${locale}`} className="btn btn-primary mt-5">{copy.manage}</Link>
        ) : recurring ? (
          <div className="mt-5">
            <RecurringMembershipCheckout state={!viewer ? "visitor" : onboardingReady(viewer) ? "ready" : "joining"}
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
