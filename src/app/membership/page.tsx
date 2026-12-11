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
import { formatDay, todayInBerlin } from "@/lib/dates";
import { chargingNotice } from "@/lib/launch-copy";
import { currentUser } from "@/lib/session";
import { isStripeConfigured, membershipEnd, recordReturn } from "@/lib/stripe-membership";

export const metadata = { title: "Membership · SimbaCasa", robots: { index: false } };
export const dynamic = "force-dynamic";

const membershipDetails = {
  en: [
    ["What’s free", "Joining, browsing and messaging other members after verification are free. You can always mark a home as taken, mark a search as found or take a post down."],
    ["What your contribution covers", "Your contribution gives you publishing access for the paid month. Everyone gets the same access and your contribution stays private."],
    ["When you need publishing access", "After launch, publishing, substantial edits, date or photo changes and relisting need active publishing access. Confirming availability, reducing a price or budget and limited factual corrections stay free."],
    ["What happens when membership ends", "Your profile stays active and you can still message other members. Eligible live posts stay up through their posted dates. You can subscribe again whenever you’re ready."],
  ],
  de: [
    ["Was kostenlos ist", "Registrierung, Suche und Nachrichten nach der Verifizierung sind kostenlos. Du kannst einen Beitrag jederzeit als erledigt markieren oder entfernen."],
    ["Was dein Beitrag ermöglicht", "Dein Beitrag ermöglicht dir das Veröffentlichen im bezahlten Monat. Alle erhalten dieselben Leistungen, und dein Beitrag bleibt privat."],
    ["Wann du eine Mitgliedschaft brauchst", "Nach der Startphase brauchst du eine aktive Mitgliedschaft zum Veröffentlichen, für wesentliche Änderungen, neue Fotos oder Zeiträume und zum erneuten Einstellen. Verfügbarkeit bestätigen, den Preis oder das Budget senken und kleine sachliche Korrekturen bleiben kostenlos."],
    ["Wenn deine Mitgliedschaft endet", "Dein Profil bleibt aktiv und du kannst weiterhin anderen Mitgliedern schreiben. Berechtigte Beiträge bleiben bis zum Ende ihrer Laufzeit online. Du kannst jederzeit wieder Mitglied werden."],
  ],
};

export default async function MembershipPage({ searchParams }: { searchParams: Promise<{ paid?: string; amount?: string; lang?: string }> }) {
  const starts = chargingNotice();
  const [viewer, { paid, amount, lang }] = await Promise.all([currentUser(), searchParams]);
  const recurring = renewalTestEnabled();
  const locale = membershipLocale(lang);
  const de = locale === "de";
  const taxNote = membershipTaxNote(locale);
  const copy = membershipCopy[locale];
  const billing = recurring && viewer ? await billingFor(viewer.id) : null;
  const payments = isStripeConfigured() && /^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY ?? "");
  const hasSubscription = billing?.subscriptionId && !["canceled", "incomplete_expired", "withdrawn"].includes(billing.status);
  // Back from Stripe: record it now rather than wait for the webhook.
  const justPaid = viewer && paid && payments ? await recordReturn(viewer.id, paid).catch(() => null) : null;
  const endsAt = viewer ? justPaid ?? await membershipEnd(viewer.id) : null;
  const until = endsAt && formatDay(todayInBerlin(endsAt));

  return (
    <div className="mx-auto max-w-3xl px-5 pt-4 pb-10 sm:px-8 sm:pt-8" lang={locale}>
      <HistoryBack fallback="/" />

      <header className="mt-5 max-w-2xl sm:mt-8">
        <h1 className="v6-display mt-3 text-balance text-petrol">{copy.title}</h1>
        <p className="mt-4 max-w-prose text-pretty text-[1.0625rem] leading-relaxed text-ink-muted">
          {copy.intro}
        </p>
      </header>

      <section aria-labelledby="membership-monthly" className="mt-6 max-w-prose sm:mt-9">
        <h2 id="membership-monthly" className="v6-h2">{copy.tagline}</h2>
        <p className="mt-3 text-pretty leading-relaxed text-ink-soft">
          {copy.same} {copy.free}
        </p>
        <p className="mt-3 text-[0.9375rem] text-ink-soft">{de ? "Bis zum Beginn der Zahlungspflicht ist ein Beitrag freiwillig." : "Contributing before charging starts is entirely optional."}</p>
        {taxNote && <p className="mt-2 text-sm text-ink-muted">{taxNote}</p>}
        <Link className="v6-link mt-2 inline-block text-sm" href={`/membership?lang=${locale === "de" ? "en" : "de"}`}>{copy.language}</Link>
        {until && (
          <p role="status" className="mt-5 border-l-4 border-gold bg-gold-tint px-4 py-3 text-pretty text-ink">
            {justPaid && (de ? "Danke! " : "Thank you! ")}
            {de ? "Deine Mitgliedschaft läuft bis zum" : "Your membership runs until"} <strong>{until}</strong>.
          </p>
        )}
        {hasSubscription || until ? (
          <Link href={`/profile/membership?lang=${locale}`} className="btn btn-primary mt-5">{copy.manage}</Link>
        ) : recurring ? (
          <div className="mt-5">
            <RecurringMembershipCheckout state={!viewer ? "visitor" : onboardingReady(viewer) ? "ready" : "joining"}
              locale={locale} amount={(monthlyContributionCents(amount) ?? DEFAULT_MONTHLY_CENTS) / 100} ownerId={viewer?.id} />
          </div>
        ) : (
          <>
            <div className="mt-5"><MembershipPicker locale={locale} /></div>
            <p className="mt-2 text-sm text-ink-muted">{de ? "Mitgliedschaftszahlungen sind noch nicht verfügbar." : "Membership payments aren’t open yet."}</p>
          </>
        )}
      </section>

      <section aria-labelledby="membership-launch" className="mt-9 bg-gold-tint px-5 py-7 sm:mt-12 sm:px-8 sm:py-9">
        <h2 id="membership-launch" className="v6-h1 text-balance">{de ? "Gemeinsam geht’s los." : "Let’s get started together."}</h2>
        <div className="mt-3 max-w-prose space-y-3 text-pretty leading-relaxed text-ink-soft">
          <p>{copy.launch}</p>
          <p>{de ? "Nach der Startphase gelten für Änderungen und erneutes Einstellen die dann geltenden Veröffentlichungsregeln." : "Editing or relisting after launch follows the publishing rules in effect at that time."}</p>
          {starts && <p className="text-sm">{starts}</p>}
        </div>
      </section>

      <section aria-labelledby="membership-details" className="mt-6 max-w-prose sm:mt-9">
        <h2 id="membership-details" className="v6-h2">{de ? "Gut zu wissen." : "Good to know."}</h2>
        <div className="mt-3">
          {membershipDetails[locale].map(([title, copy]) => (
            <details key={title}>
              <summary className="min-h-11 cursor-pointer py-3 text-[0.9375rem] font-medium text-petrol hover:underline underline-offset-4">
                {title}
              </summary>
              <p className="mb-3 pl-4 text-[0.9375rem] leading-relaxed text-ink-muted">{copy}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
