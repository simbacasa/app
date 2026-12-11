import { membershipTaxNote } from "@/lib/membership-tax";
import { membershipLegalSummary } from "@/lib/legal-membership-copy";
import { contribution } from "@/lib/membership-contract";
import { monthlyContributionCents } from "@/lib/membership-contribution";
import { membershipTermsV04 } from "@/lib/membership-terms-v04";
import { membershipTermsMonthly } from "@/lib/membership-terms-monthly";
import Link from "next/link";
import { MEMBERSHIP_TERMS_VERSION, renewalTestEnabled } from "@/lib/membership-contract";
import { HistoryBack } from "@/components/v6/history-back";
export const metadata = { title: "Terms · SimbaCasa" };

export default async function TermsPage({ searchParams }: { searchParams: Promise<{ lang?: string; amount?: string }> }) {
  const { lang, amount } = await searchParams;
  const de = lang === "de";
  const taxNote = membershipTaxNote(de ? "de" : "en");
  const legal = membershipLegalSummary[de ? "de" : "en"];
  const selected = monthlyContributionCents(amount);
  return (
    <div className="mx-auto max-w-prose px-4 pt-4 pb-12" lang={de ? "de" : "en"}>
      <div className="mb-2"><HistoryBack fallback="/" /></div>
      <h1 className="text-2xl font-medium tracking-tight">{de ? "AGB" : "Terms and Conditions"}</h1>
      <Link className="v6-link mt-2 inline-block text-sm" href={`/terms?lang=${de ? "en" : "de"}${selected ? `&amount=${selected / 100}` : ""}`}>{legal.languages}</Link>
      <p className="mt-4 text-ink-soft leading-relaxed">{de
        ? "SimbaCasa ist ein Schwarzes Brett für Wohnraum. Wir bringen Menschen zusammen. Wir vermieten, verwalten und vermitteln keine Wohnungen."
        : "Short version: this is a noticeboard. We introduce people and then get out of the way. We don’t rent out, manage or broker homes."}
      </p>

      {de ? <Section title="Was SimbaCasa macht">
        <p>SimbaCasa zeigt Angebote und Gesuche. Gespräche, Vereinbarungen, Mietzahlungen und Schlüsselübergaben erfolgen direkt zwischen den Beteiligten. Wir nehmen keine Mietzahlungen oder Kautionen entgegen und garantieren nicht, dass eine Unterkunft verfügbar ist oder Vereinbarungen eingehalten werden.</p>
      </Section> : <Section title="What this site does">
        <p>
          It lists places and helps you find them. That's all. Every
          conversation, agreement, payment and key handover happens directly
          between you and the other person, off this site.
        </p>
        <p>
          We don't handle rent or hold deposits,
          check that a place exists, or guarantee that anyone will do what they
          said. We have no way to get your money back if something goes wrong.
        </p>
      </Section>}

      <section className="mt-8 space-y-3" id="monthly-membership">
        <h2 className="v6-h2">{de ? "Monatsmitgliedschaft" : "Monthly membership"}</h2>
        <p className="text-sm text-ink-muted">{de ? "Entwurf zur rechtlichen Prüfung" : "Draft pending legal review"} · {MEMBERSHIP_TERMS_VERSION}</p>
        <section>
          <h3 className="font-medium">{legal.pricing}</h3>
          <p className="mt-1 text-ink-soft">{legal.payment}</p>
          {taxNote && <p className="mt-1 text-sm text-ink-muted">{taxNote}</p>}
          {selected !== null && <p className="mt-1 font-medium">{legal.selected} · {contribution(selected, de ? "de" : "en")}</p>}
          {de && process.env.MEMBERSHIP_BILLING_CONTACT && <p className="mt-2 text-sm text-ink-muted">
            Benötigst du eine Rechnung mit deinen persönlichen Daten oder Firmendaten?{" "}
            <a className="v6-link" href={`mailto:${process.env.MEMBERSHIP_BILLING_CONTACT}`}>Kontaktiere uns.</a>
          </p>}
        </section>
        <div className="space-y-4">
          {membershipTermsMonthly[de ? "de" : "en"].map(([heading, paragraph]) => (
            <section key={heading}>
              <h3 className="font-medium">{heading}</h3>
              <p className="mt-1 text-ink-soft">{paragraph}</p>
            </section>
          ))}
        </div>
        <section id="withdrawal-information" className="scroll-mt-6">
          <h3 className="font-medium">{legal.withdrawal}</h3>
          <p className="mt-1 text-ink-soft">{legal.instruction}</p>
          <p className="mt-1 text-sm text-ink-muted">{legal.review}</p>
        </section>
        {renewalTestEnabled() && <p className="flex flex-wrap gap-4">
          <Link className="v6-link" href={`/membership/cancel?lang=${de ? "de" : "en"}`}>{de ? "Verträge hier kündigen" : "Cancel your contract"}</Link>
          <Link className="v6-link" href={`/membership/withdraw?lang=${de ? "de" : "en"}`}>{de ? "Vertrag widerrufen" : "Withdraw from your contract"}</Link>
        </p>}
      </section>

      <details className="mt-5" id="annual-membership">
        <summary className="v6-link">{de ? "Bisherige Bedingungen für Jahresmitgliedschaften" : "Previous terms for annual memberships"}</summary>
        <div className="mt-3 space-y-4">
          {membershipTermsV04[de ? "de" : "en"].map(([heading, paragraph]) =>
            <section key={heading}><h3 className="font-medium">{heading}</h3><p className="mt-1 text-ink-soft">{paragraph}</p></section>)}
        </div>
      </details>

      {de ? <>
        <Section title="Was wir von dir erwarten"><p>Stelle nur echte Unterkünfte ein, über die du tatsächlich verfügen kannst, und gib die verfügbaren Zeiträume korrekt an. Nimm deinen Beitrag herunter, sobald das Angebot erledigt ist. Gehe respektvoll mit anderen Mitgliedern um.</p><p>Nutze Kontaktdaten nur, um wegen des jeweiligen Beitrags nachzufragen. Veröffentliche ein Angebot nicht mehrfach und sammle keine Daten automatisiert.</p></Section>
        <Section title="Angebote nur für FLINTA"><p>Manche Gastgeberinnen und Gastgeber richten ihr Angebot nur an FLINTA-Personen. Diese Auswahl ist gekennzeichnet und muss respektiert werden. Verstöße können zum Ausschluss führen.</p></Section>
        <Section title="Moderation"><p>Beiträge können gemeldet werden. Bei Betrug, doppelten Beiträgen oder Missbrauch können wir Beiträge ausblenden oder Konten entfernen. Unser Team bemüht sich, Meldungen zu prüfen.</p></Section>
        <Section title="Mietrecht"><p>Für Untervermietung und Kurzzeitvermietung gelten örtliche Regeln. In Berlin gehört dazu unter anderem das Zweckentfremdungsverbot. Prüfe vor dem Veröffentlichen, was für dich, deinen Mietvertrag und den Ort gilt.</p></Section>
      </> : <>
      <Section title="What we ask of you">
        <p>
          Post real places you actually control, on dates you can actually
          offer. Take your listing down when it's gone. Treat people the way
          you'd want to be treated in a stranger's flat.
        </p>
        <p>
          Don't use contact details from this site for anything other than
          asking about the place. Don't post the same flat repeatedly. Don't
          scrape it.
        </p>
      </Section>

      <Section title="FLINTA-only listings">
        <p>
          Some hosts offer their place to FLINTA people only. We show that as a
          badge and trust people to respect it. Ignoring it is a good way to be
          removed from the board.
        </p>
      </Section>

      <Section title="Moderation">
        <p>
          Anyone can report a listing. We may hide listings or remove accounts
          when something is clearly wrong, such as a scam, a duplicate post or abuse. We're a
          few volunteers, so this is best-effort rather than a service.
        </p>
      </Section>

      <Section title="Rental law">
        <p>
          Most cities have rules on subletting and more rules on short-term letting
          (in Berlin, the Zweckentfremdungsverbot, among others). Whether you're allowed
          to offer a place is between you, your landlord and the city. Please
          look into it before posting.
        </p>
      </Section>
      </>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="font-medium">{title}</h2>
      <div className="mt-2 space-y-3 text-ink-soft leading-relaxed">{children}</div>
    </section>
  );
}
