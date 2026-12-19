import { ContactUs } from "@/components/contact-us";
import { BackToSimbaCasa } from "@/components/v6/back-link";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { LegalLanguageSelector } from "@/components/legal-language-selector";
import { stripeIdentityProvider } from "@/lib/hosted-identity-policy";
import type { identitySandboxChoices } from "@/lib/identity-sandbox-routing";

type Choices = Awaited<ReturnType<typeof identitySandboxChoices>>;

export function HostedIdentityWindow({ choices, german, unavailable }: {
  choices: Choices; german: boolean; unavailable: boolean;
}) {
  const { attempt, request, stripe, didit } = choices;
  const de = german;
  const lang = de ? "de" : "en";
  const expired = !!attempt && attempt.status === "pending" && attempt.expiresAt <= new Date();
  const status = expired ? "expired" : attempt?.status;
  const failure = attempt?.failureReason;
  const manual = Boolean(request?.manualRequestedAt);
  const title = de ? "Deine Identität bestätigen" : "Verify your identity";
  const copy = manual
    ? (de ? "Die manuelle Prüfung wurde angefragt. Deine Bewerbung bleibt offen." : "Manual review requested. Your application remains pending.")
    : status === "verified"
    ? (de ? "Der Sandbox-Test war erfolgreich. Bewerbung und Aktivierung werden getrennt geprüft." : "The sandbox check succeeded. Application approval and activation are separate steps.")
    : failure === "human-review"
    ? (de ? "Das Team muss das Ergebnis prüfen. Deine Bewerbung bleibt offen." : "The team needs to review this result. Your application remains pending.")
    : failure === "consent-declined"
    ? (de ? "Du hast den automatisierten Abgleich abgelehnt. Du kannst eine manuelle Prüfung anfragen." : "You declined automated matching. You can request manual verification.")
    : failure === "unsupported-document"
    ? (de ? "Dieses Dokument wird nicht unterstützt. Versuche ein anderes Dokument oder kontaktiere uns." : "This document isn’t supported. Try another document or contact us.")
    : status === "inconclusive"
    ? (de ? "Die Prüfung konnte nicht abgeschlossen werden. Deine Bewerbung bleibt offen." : "The check couldn’t be completed. Your application remains pending.")
    : status === "expired"
    ? (failure === "cancelled" ? (de ? "Die Prüfung wurde abgebrochen." : "The verification was cancelled.")
      : (de ? "Diese Verifizierungssitzung ist abgelaufen." : "This verification session has expired."))
    : status === "pending"
    ? (de ? "Deine Prüfung ist noch offen." : "Your verification is pending.")
    : (de ? "Verwende für diesen Sandbox-Test nur Beispieldaten." : "Use sample data only for this sandbox test.");
  const retry = status === "inconclusive" || status === "expired";
  const startLabel = retry ? (de ? "Erneut versuchen" : "Try again") : title;
  const showActions = !manual && status !== "verified" && failure !== "human-review" && failure !== "consent-declined";
  const stripeAttempt = attempt?.provider === stripeIdentityProvider;
  const cleanup = attempt?.evidenceCleanupQueuedAt && !attempt.evidenceCleanupCompletedAt;
  return <div className="mx-auto max-w-xl px-5 pt-6 pb-10 sm:pt-12" lang={lang}>
    <BackToSimbaCasa de={de} />
    <section className="special-window border border-petrol-deep bg-paper">
      <WindowTitleBar label={title} action={<LegalLanguageSelector locale={lang} />} />
      <div className="space-y-3 p-4 sm:p-5">
        <h1 className="v6-h1">{title}</h1>
        <p role="status" className="text-body text-ink-muted">{copy}</p>
        {unavailable && <p role="status" className="text-sm">{de ? "Die Verifizierung ist vorübergehend nicht verfügbar." : "Verification is temporarily unavailable."}</p>}
        {cleanup && <p className="text-sm">{de ? "Die Löschung der Nachweise steht noch aus." : "Evidence deletion is still pending."}</p>}
        {showActions && didit && <form action="/api/id-check/didit-sandbox/start" method="post">
          <input type="hidden" name="lang" value={lang} />
          <button type="submit" className="btn btn-primary">{startLabel}</button>
        </form>}
        {showActions && stripe && !cleanup && <form action="/api/id-check/stripe-sandbox/start" method="post" className="space-y-2">
          <input type="hidden" name="lang" value={lang} />
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="automatedMatching" value="yes" required />
            {de ? "Ich stimme dem automatisierten Gesichtsabgleich in diesem Sandbox-Test zu."
              : "I agree to automated facial matching for this sandbox test."}
          </label>
          <button type="submit" className="btn btn-primary">{stripeAttempt ? startLabel : de ? "Andere Verifizierungsmethode nutzen" : "Use another verification method"}</button>
        </form>}
        {!manual && status !== "verified" && <form action="/api/id-check/manual-review" method="post">
          <input type="hidden" name="lang" value={lang} />
          <button type="submit" className="v6-link min-h-11">{de ? "Manuelle Prüfung anfragen" : "Request manual verification"}</button>
        </form>}
        {attempt && !attempt.evidenceCleanupQueuedAt && <form action={stripeAttempt ? "/api/id-check/stripe-sandbox/withdraw" : "/api/id-check/didit-sandbox/withdraw"} method="post">
          <input type="hidden" name="lang" value={lang} />
          <button type="submit" className="v6-link min-h-11">{de ? "Sandbox-Nachweise löschen" : "Delete sandbox evidence"}</button>
        </form>}
        <ContactUs context="identity" topic="technical" label={de ? "Kontakt aufnehmen" : "Contact us"} />
      </div>
    </section>
  </div>;
}
