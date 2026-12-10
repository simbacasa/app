import { ReturnToPublishingDraft } from "@/components/return-to-publishing-draft";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { billingFor, membershipHistory } from "@/lib/membership-renewal";
import { billingDate, contribution, plannedTermination, renewalTestEnabled } from "@/lib/membership-contract";
import { membershipCopy, membershipLocale } from "@/lib/membership-copy";
import { ManageMembership } from "@/components/manage-membership";

export const dynamic = "force-dynamic";
export const metadata = { title: "Membership · SimbaCasa", robots: { index: false } };

export default async function ProfileMembership({ searchParams }: { searchParams: Promise<{ lang?: string; checkout?: string }> }) {
  const [user, { lang, checkout }] = await Promise.all([currentUser(), searchParams]);
  if (!user || user.isBanned) redirect("/sign-in?next=/profile/membership");
  const [billing, payments] = await Promise.all([billingFor(user.id), membershipHistory(user.id)]);
  const locale = membershipLocale(lang ?? billing?.locale);
  const de = locale === "de";
  const copy = membershipCopy[locale];
  const now = new Date();
  const current = payments.find((p) => p.startsAt <= now && p.endsAt > now);
  const billingActive = billing?.subscriptionId && ["active", "past_due", "unpaid"].includes(billing.status);
  const grace = billing?.graceUntil && billing.graceUntil > now;
  const failed = billing?.status === "past_due" || billing?.status === "unpaid";
  const paidCents = current?.amountCents ?? payments.find((p) => p.amountCents)?.amountCents ?? billing?.contributionCents ?? 0;
  let termination = billing?.renewalAt ?? now;
  if (billing?.startsAt) {
    const initialEnd = new Date(billing.startsAt);
    initialEnd.setUTCFullYear(initialEnd.getUTCFullYear() + 1);
    termination = new Date(Math.min(termination.getTime(), plannedTermination(now, initialEnd).getTime()));
  }

  return (
    <div className="mx-auto max-w-2xl px-5 py-8">
      <div className="flex justify-between">
        <Link href="/profile" className="v6-link">{de ? "Zurück zum Profil" : "Back to profile"}</Link>
        <Link href={`?lang=${de ? "en" : "de"}`} className="v6-link">{copy.language}</Link>
      </div>
      <h1 className="v6-h1 mt-6">{de ? "Deine Mitgliedschaft" : "Your membership"}</h1>
      <p className="mt-3 text-ink-muted">{copy.free}</p>
      {checkout === "returned" && !current && <p role="status" className="mt-4">{copy.processing}</p>}
      <section className="mt-6 space-y-4">
        {billingActive && billing ? (
          <>
            <dl className="grid gap-3 border-y border-line py-4 sm:grid-cols-2">
              <div><dt>Status</dt><dd>{failed ? (de ? "Zahlung offen" : "Payment due") : billing.cancelAt ? (de ? "Endet nach Kündigung" : "Ending after cancellation") : (de ? "Aktiv" : "Active")}</dd></div>
              <div><dt>{de ? "Automatische Verlängerung" : "Automatic renewal"}</dt><dd>{billing.cancelAt ? (de ? "Aus" : "Off") : (de ? "An" : "On")}</dd></div>
              <div><dt>{de ? "Aktueller Jahresbeitrag" : "Current annual contribution"}</dt><dd>{contribution(paidCents, locale)}</dd></div>
              {billing.startsAt && <div><dt>{de ? "Mitglied seit" : "Membership started"}</dt><dd>{billingDate(billing.startsAt, locale)}</dd></div>}
              {billing.cancelAt ? <div><dt>{de ? "Endet am" : "Ends on"}</dt><dd>{billingDate(billing.cancelAt, locale)}</dd></div>
                : billing.renewalAt && <div><dt>{de ? "Nächste Verlängerung" : "Next renewal"}</dt><dd>{billingDate(billing.renewalAt, locale)}</dd></div>}
              {!billing.cancelAt && billing.contributionCents !== paidCents && <div><dt>{de ? "Nächster Beitrag" : "Next contribution"}</dt><dd>{contribution(billing.contributionCents, locale)}</dd></div>}
            </dl>
            {billing.cancelAt && <p>{de ? "Automatische Verlängerung aus. Dein Konto, dein Profil und deine Verifizierung bleiben bestehen." : "Automatic renewal is off. Your account, profile and verification stay active."}</p>}
            {failed && <p role="status">{grace ? (de ? `Deine Zahlung ist fehlgeschlagen. Du kannst bis zum ${billingDate(billing.graceUntil!, locale)} weiter veröffentlichen.` : `Your payment failed. Publishing stays available until ${billingDate(billing.graceUntil!, locale)}.`)
              : (de ? "Veröffentlichen, Bearbeiten und erneutes Einstellen sind pausiert. Deine laufenden Beiträge bleiben sichtbar." : "New publishing, editing and relisting are paused. Your live posts stay visible and matchable.")}</p>}
            {renewalTestEnabled() && <p className="break-all text-sm text-ink-muted">{de ? "Vertragsnummer" : "Contract reference"} · {billing.subscriptionId}</p>}
            {renewalTestEnabled() && <ManageMembership locale={locale} cents={billing.contributionCents} paidCents={paidCents}
              renewal={billing.renewalAt ? billingDate(billing.renewalAt, locale) : ""} termination={billingDate(termination, locale)}
              cancelled={Boolean(billing.cancelAt)} canAdjust={!billing.cancelAt && !failed} onHold={billing.status === "unpaid"} />}
          </>
        ) : current ? (
          <>
            <p>{de ? "Dein bezahltes Jahr läuft bis zum" : "Your paid year runs until"} {billingDate(current.endsAt, locale)}.</p>
            <p>{de ? "Die automatische Verlängerung ist aus. Du kannst nach Ablauf eine Jahresmitgliedschaft abschließen." : "Automatic renewal is off. You can start an annual membership when your current paid period ends."}</p>
          </>
        ) : (
          <>
            <p>{de ? "Du bist Teil von SimbaCasa. Werde Jahresmitglied, wenn es für dich passt." : "You’re part of SimbaCasa. Become an annual member whenever you’re ready."}</p>
            <p>{de ? "Community" : "Community"} · {user.memberStatus === "member" ? (de ? "Freigeschaltet" : "Approved") : (de ? "Einrichtung läuft" : "Setup in progress")} · {user.idCheckStatus === "verified" ? (de ? "Identität bestätigt" : "Identity verified") : (de ? "Identität noch nicht bestätigt" : "Identity not yet verified")}</p>
            <Link href={`/membership?lang=${locale}`} className="btn btn-primary">{de ? "Mitgliedschaft ansehen" : "Explore membership"}</Link>
          </>
        )}
      </section>
      {(current || grace) && <ReturnToPublishingDraft german={de} />}
      {payments.length > 0 && <section className="mt-8">
        <h2 className="v6-h2">{de ? "Zahlungsverlauf" : "Payment history"}</h2>
        <ul className="mt-3 divide-y divide-line">
          {payments.map((payment) => <li key={payment.id} className="flex justify-between gap-4 py-2">
            {billingDate(payment.startsAt, locale)}<span>{payment.amountCents !== null ? contribution(payment.amountCents, locale) : ""}</span>
          </li>)}
        </ul>
      </section>}
    </div>
  );
}
