import { onboardingReady } from "@/lib/onboarding-progress";
import Link from "next/link";
import { RecurringMembershipCheckout } from "@/components/recurring-membership-checkout";
import { renewalTestEnabled } from "@/lib/membership-contract";
import { membershipCopy, membershipLocale } from "@/lib/membership-copy";
import { billingFor } from "@/lib/membership-renewal";
import { amountToCents } from "@/lib/stripe-membership";
import { MembershipCheckout } from "@/components/membership-checkout";
import { MembershipPicker } from "@/components/membership-picker";
import { HistoryBack } from "@/components/v6/history-back";
import { formatDay, todayInBerlin } from "@/lib/dates";
import { chargingNotice } from "@/lib/launch-copy";
import { currentUser } from "@/lib/session";
import { isStripeConfigured, membershipEnd, recordReturn } from "@/lib/stripe-membership";

export const metadata = { title: "Membership · SimbaCasa", robots: { index: false } };
export const dynamic = "force-dynamic";

const membershipDetails = [
  ["What’s free", "Joining, browsing and messaging other members after verification are free. You can always mark a home as taken, mark a search as found or take a post down."],
  ["What your contribution covers", "Your contribution gives you one year of publishing access. Everyone gets the same access and your contribution stays private."],
  ["When you need publishing access", "Once charging starts, you’ll need active publishing access to publish, edit or relist a home offer or search."],
  ["What happens when your year ends", "Your profile stays active and you can still message other members. Posts already live stay up through their posted dates, unless you mark them as taken or found or take them down. You can choose to renew whenever you’re ready. One-time contributions are never converted automatically."],
];

const detailsDe = [
  ["Was kostenlos ist", "Der Zugang zur Community, das Stöbern und Nachrichten nach der Verifizierung sind kostenlos. Du kannst einen Beitrag jederzeit als vergeben oder gefunden markieren oder ihn entfernen."],
  ["Was dein Beitrag ermöglicht", "Dein Beitrag ermöglicht dir ein Jahr lang das kostenpflichtige Veröffentlichen. Alle erhalten dieselben Leistungen. Dein Beitrag bleibt privat."],
  ["Wann du eine Mitgliedschaft brauchst", "Nach der Startphase brauchst du für kostenpflichtige Veröffentlichungen und ihre Bearbeitung eine aktive Mitgliedschaft."],
  ["Was nach deinem Mitgliedsjahr passiert", "Dein Profil bleibt aktiv und du kannst weiterhin Nachrichten schreiben. Bereits veröffentlichte Beiträge bleiben bis zum Ende ihrer Laufzeit sichtbar. Einmalzahlungen werden nie automatisch verlängert."],
];

export default async function MembershipPage({ searchParams }: { searchParams: Promise<{ paid?: string; amount?: string; lang?: string }> }) {
  const starts = chargingNotice();
  const [viewer, { paid, amount, lang }] = await Promise.all([currentUser(), searchParams]);
  const recurring = renewalTestEnabled();
  const locale = membershipLocale(lang);
  const copy = membershipCopy[locale];
  const de = locale === "de";
  const billing = recurring && viewer ? await billingFor(viewer.id) : null;
  const payments = isStripeConfigured() && /^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY ?? "");
  const hasSubscription = billing?.subscriptionId && !["canceled", "incomplete_expired"].includes(billing.status);
  // Back from Stripe: record it now rather than wait for the webhook.
  const justPaid = viewer && paid && payments ? await recordReturn(viewer.id, paid).catch(() => null) : null;
  const endsAt = viewer ? justPaid ?? await membershipEnd(viewer.id) : null;
  const until = endsAt && formatDay(todayInBerlin(endsAt));

  return (
    <div className="mx-auto max-w-3xl px-5 pt-4 pb-10 sm:px-8 sm:pt-8">
      <HistoryBack fallback="/" />
      <Link href={`/membership?lang=${locale === "de" ? "en" : "de"}${amount ? `&amount=${encodeURIComponent(amount)}` : ""}`} className="v6-link float-right">{copy.language}</Link>

      <header className="mt-8 max-w-2xl sm:mt-12">
        <p className="v6-edition">{de ? "Mitgliedschaft" : "Membership"}</p>
        <h1 className="v6-display mt-3 text-balance text-petrol">{copy.title}</h1>
        <p className="mt-4 max-w-prose text-pretty text-[1.0625rem] leading-relaxed text-ink-muted">
          {copy.intro}
        </p>
      </header>

      <section aria-labelledby="membership-launch" className="mt-9 bg-gold-tint px-5 py-7 sm:mt-12 sm:px-8 sm:py-9">
        <h2 id="membership-launch" className="v6-h1 text-balance">{de ? "Lass uns gemeinsam starten." : "Let’s get started together."}</h2>
        <div className="mt-3 max-w-prose space-y-3 text-pretty leading-relaxed text-ink-soft">
          <p>{copy.launch}</p>
          <p>{de ? "Für Änderungen oder erneutes Einstellen gelten nach der Startphase die dann gültigen Veröffentlichungsregeln." : "Editing or relisting after launch follows the publishing rules in effect at that time."}</p>
          {starts && <p className="text-sm">{starts}</p>}
        </div>
      </section>

      <section aria-labelledby="membership-annual" className="mt-10 max-w-prose sm:mt-14">
        <h2 id="membership-annual" className="v6-h2">{de ? "Eine Community. Eine Mitgliedschaft." : "One community. One membership."}</h2>
        <p className="mt-3 text-pretty leading-relaxed text-ink-soft">
          {copy.same} {copy.free}
        </p>
        <p className="mt-3 text-[0.9375rem] text-ink-soft">{de ? "In der Startphase ist dein Beitrag freiwillig." : "Contributing before charging starts is entirely optional."}</p>
        {until && (
          <p role="status" className="mt-5 border-l-4 border-gold bg-gold-tint px-4 py-3 text-pretty text-ink">
            {justPaid ? <>Thank you! Your membership runs until <strong>{until}</strong>. Stripe emails you the receipt.</>
              : <>Your membership runs until <strong>{until}</strong>.</>}
          </p>
        )}
        {recurring ? (
          <div className="mt-5">
            {hasSubscription || until ? (
              <Link href={`/profile/membership?lang=${locale}`} className="btn btn-primary">{copy.manage}</Link>
            ) : <RecurringMembershipCheckout state={!viewer ? "visitor" : onboardingReady(viewer) ? "ready" : "joining"}
                  locale={locale} amount={(amountToCents(amount) ?? 2500) / 100} />}
          </div>
        ) : payments ? (
          <div className="mt-5"><MembershipCheckout signedIn={Boolean(viewer)} /></div>
        ) : (
          <>
            <div className="mt-5"><MembershipPicker locale={locale} /></div>
            <p className="mt-2 text-sm text-ink-muted">{de ? "Mitgliedsbeiträge sind noch nicht möglich." : "Membership payments aren’t open yet."}</p>
          </>
        )}
      </section>

      <section aria-labelledby="membership-details" className="mt-10 max-w-prose sm:mt-14">
        <h2 id="membership-details" className="v6-h2">{de ? "Gut zu wissen." : "Good to know."}</h2>
        <div className="mt-3">
          {(de ? detailsDe : membershipDetails).map(([title, copy]) => (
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
