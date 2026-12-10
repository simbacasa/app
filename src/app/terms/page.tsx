import Link from "next/link";
import { MEMBERSHIP_TERMS_VERSION, renewalTestEnabled } from "@/lib/membership-contract";
import { HistoryBack } from "@/components/v6/history-back";
export const metadata = { title: "Terms · SimbaCasa" };

export default async function TermsPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const de = (await searchParams).lang === "de";
  return (
    <div className="mx-auto max-w-prose px-4 pt-4 pb-12">
      <div className="mb-2"><HistoryBack fallback="/" /></div>
      <h1 className="text-2xl font-medium tracking-tight">Terms</h1>
      <p className="mt-4 text-ink-soft leading-relaxed">
        Short version: this is a noticeboard. We introduce people and then
        get out of the way. We don&apos;t rent out, manage or broker homes.
      </p>

      <Section title="What this site does">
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
      </Section>

      {renewalTestEnabled() && <section className="mt-8 space-y-3" id="annual-membership">
        <h2 className="v6-h2">{de ? "Jahresmitgliedschaft" : "Annual membership"}</h2>
        <p className="text-sm text-ink-muted">{de ? "Entwurf für den Testbetrieb" : "Draft for testing"} · {MEMBERSHIP_TERMS_VERSION}</p>
        <p>{de ? "Der Zugang zur Community bleibt kostenlos. Die Jahresmitgliedschaft ermöglicht kostenpflichtige Veröffentlichungen. Dein Beitrag beträgt mindestens 10 € im Jahr. Alle Beiträge bieten dieselben Leistungen." : "Community access stays free. Annual membership unlocks paid publishing. Your contribution starts at €10 per year. All amounts provide the same benefits."}</p>
        <p>{de ? "Die ersten zwölf Monate werden im Voraus bezahlt. Wenn du der automatischen Verlängerung zustimmst, läuft der Vertrag danach auf unbestimmte Zeit weiter und dein Beitrag wird jährlich eingezogen. Änderungen gelten ab der nächsten Zahlung. Bestehende Einmalzahlungen werden nicht automatisch umgestellt." : "The first twelve months are paid in advance. If you agree to automatic renewal, your agreement then continues indefinitely and your contribution is billed annually. Changes apply from the next payment. Existing one-time payments are never converted automatically."}</p>
        <p>{de ? "In den ersten sechs Wochen nach dem Start sind Veröffentlichungen kostenlos. Bereits laufende Beiträge bleiben nach einer fehlgeschlagenen Verlängerung sichtbar. Du hast 14 Tage Zeit, die Zahlung zu klären. Dein Community-Konto bleibt bestehen." : "Publishing is free for the first six weeks after launch. Live posts remain visible if a renewal payment fails. You have a 14-day grace period to resolve the payment. Your community account stays active."}</p>
        <p>{de ? "Im Test endet eine Kündigung im ersten Jahr zum Ende der ersten zwölf Monate. Danach gilt eine Frist von höchstens einem Monat. Fristen, anteilige Erstattung und Widerrufsbelehrung sind vor dem Start rechtlich zu prüfen." : "In testing, cancellation during the first year takes effect at the end of the first twelve months. After that, notice is at most one month. Notice, proportional refunds and withdrawal information require review before launch."}</p>
        <p className="flex flex-wrap gap-4">
          <Link className="v6-link" href={`/membership/cancel?lang=${de ? "de" : "en"}`}>{de ? "Verträge hier kündigen" : "Cancel your contract"}</Link>
          <Link className="v6-link" href={`/membership/withdraw?lang=${de ? "de" : "en"}`}>{de ? "Vertrag widerrufen" : "Withdraw from your contract"}</Link>
        </p>
      </section>}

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
