import Link from "next/link";
import { ApplicationScene } from "@/components/v6/application-scene";
import { RetroError } from "@/components/v6/retro-error";
import { HostedIdentityFinished } from "@/components/hosted-identity-finished";
import { PracticeIdNote } from "@/components/practice-id-note";
import { IdentityStartForm } from "@/components/identity-start-form";
import styles from "./hosted-identity-window.module.css";
import { ContactUs } from "@/components/contact-us";
import { BackToSimbaCasa } from "@/components/v6/back-link";
import { LegalLanguageSelector } from "@/components/legal-language-selector";
import { awaitsHumanReview, stripeIdentityProvider } from "@/lib/hosted-identity-policy";
import type { ProviderReading } from "@/lib/didit-identity-event";
import type { identitySandboxChoices } from "@/lib/identity-sandbox-routing";

type Choices = Awaited<ReturnType<typeof identitySandboxChoices>>;

/** waitingFor is the provider's own answer about an open check. Without it we don't know whether the person finished. */
export function HostedIdentityWindow({ choices, waitingFor, german, unavailable, applicationHref }: {
  choices: Choices; waitingFor?: ProviderReading["waitingFor"]; german: boolean; unavailable: boolean; applicationHref: string;
}) {
  const { attempt, request, stripe, didit, canSwitch, limit } = choices;
  const de = german;
  const lang = de ? "de" : "en";
  const expired = !!attempt && attempt.status === "pending" && attempt.expiresAt <= new Date();
  // Once its documents are due for deletion an open check can't be finished any more.
  const closed = attempt?.status === "pending" && Boolean(attempt.evidenceCleanupQueuedAt);
  const status = expired || closed ? "expired" : attempt?.status;
  const failure = attempt?.failureReason;
  const manual = Boolean(request?.manualRequestedAt);
  const stripeAttempt = attempt?.provider === stripeIdentityProvider;
  const cleanup = Boolean(attempt?.evidenceCleanupQueuedAt && !attempt.evidenceCleanupCompletedAt);
  const retry = status === "expired" || status === "inconclusive";
  const stripeResume = stripeAttempt && attempt && status === "inconclusive" && !cleanup
    && !attempt?.evidenceCleanupQueuedAt && Boolean(attempt?.hostedStartKey)
    && attempt.expiresAt > new Date() && (failure === "retryable" || failure === "unsupported-document");
  const stripeExpired = stripeAttempt && attempt!.expiresAt <= new Date();
  const stripeAvailable = stripe && (!stripeAttempt || stripeExpired || !cleanup) && (!stripeAttempt || !retry
    || stripeExpired || stripeResume || Boolean(attempt?.evidenceCleanupCompletedAt) || failure === "cancelled");
  const preparing = retry && cleanup && !didit && !stripeAvailable
    && Boolean(stripeAttempt || (request?.fallbackReason && request.fallbackAttemptId === attempt?.id));
  const screen = manual ? "manual"
    : status === "verified" ? "verified"
    : awaitsHumanReview(attempt) ? "review"
    : failure === "consent-declined" ? "consent"
    : limit === "person" ? "personLimit"
    : limit === "day" ? "dayLimit"
    : preparing ? "preparing"
    : unavailable ? "unavailable"
    : status === "pending" ? (waitingFor === "applicant" ? "continue" : "processing")
    : retry ? "retry"
    : "start";
  const retryMessage = failure === "cancelled"
    ? (de ? "Deine Verifizierung wurde unterbrochen." : "Your verification was interrupted.")
    : status === "expired"
    ? (de ? "Deine Verifizierungssitzung ist abgelaufen." : "Your verification session has expired.")
    : failure === "unsupported-document"
    ? (de ? "Dieses Dokument wird nicht unterstützt. Versuche es mit einem anderen Ausweisdokument."
      : "This document isn’t supported. Please try another one.")
    : (de ? "Wir konnten deine Identität nicht bestätigen." : "We couldn’t complete your identity check.");

  const [title, description] = {
    start: [de ? "Deine Identität bestätigen" : "Verify your identity",
      de ? "Ein bisschen Vertrauen macht viel aus. Damit SimbaCasa eine sichere Gemeinschaft bleibt, bitten wir alle, ihre Identität zu bestätigen."
        : "A little trust goes a long way. To keep SimbaCasa a safe community, we ask everyone to verify their identity."],
    continue: [de ? "Mach da weiter, wo du aufgehört hast." : "Pick up where you left off.",
      de ? "Deine Identitätsprüfung ist noch nicht abgeschlossen. Bist du gerade fertig geworden? Dann warte kurz und lade diese Seite neu."
        : "Your identity check isn’t finished yet. If you’ve only just completed it, give it a moment and refresh this page."],
    processing: [de ? "Wir prüfen deine Identität." : "We’re checking your identity.",
      waitingFor ? (de ? "Du musst im Moment nichts weiter tun." : "You don’t need to do anything else right now.")
        : (de ? "Wenn du fertig bist, musst du nichts weiter tun. Wenn nicht, kannst du hier weitermachen."
          : "If you’ve finished, there’s nothing else to do. If not, you can carry on here.")],
    verified: [de ? "Deine Identität ist bestätigt." : "Identity verified",
      de ? "Deine Bewerbung ist bei uns. Sobald wir sie geprüft haben, melden wir uns bei dir auf Telegram."
        : "Your application is with us. We’ll be in touch on Telegram once we’ve had a chance to review it."],
    preparing: [de ? "Wir bereiten deinen nächsten Versuch vor." : "We’re preparing your next attempt.",
      de ? "Schau in Kürze wieder vorbei." : "Please check back shortly."],
    retry: [de ? "Versuchen wir es noch einmal." : "Let’s try that again.", retryMessage],
    review: [de ? "Wir schauen genauer hin." : "We’ll take a closer look.",
      de ? "Unser Team muss deine Verifizierung prüfen. Wir melden uns, sobald es Neuigkeiten gibt."
        : "Our team needs to review your verification. We’ll let you know when there’s an update."],
    manual: [de ? "Wir melden uns bei dir." : "We’ll be in touch.",
      de ? "Deine Anfrage für eine manuelle Prüfung ist angekommen. Wir melden uns mit den nächsten Schritten."
        : "Your request for manual verification has been received. We’ll let you know about the next steps."],
    consent: [de ? "Du hast die Wahl." : "It’s up to you.",
      de ? "Wenn du keinen automatischen Abgleich möchtest, prüft unser Team deinen Ausweis selbst."
        : "If you’d rather skip the automated comparison, our team can check your ID instead."],
    personLimit: [de ? "Ab hier übernimmt unser Team." : "Our team will take it from here.",
      de ? "Die automatische Prüfung hat bei dir leider nicht geklappt. Schick uns ein Foto von deinem Ausweis und ein Selfie und wir vergleichen sie selbst."
        : "The automatic check didn’t work out this time. Send us a photo of your ID and a selfie and we’ll compare them by eye."],
    dayLimit: [de ? "Heute prüft unser Team." : "Our team can check your ID today.",
      de ? "Die automatische Prüfung macht bis morgen Pause. Schick uns ein Foto von deinem Ausweis und ein Selfie oder schau morgen wieder vorbei."
        : "The automatic check is taking a break until tomorrow. Send us a photo of your ID and a selfie or come back tomorrow."],
    unavailable: [de ? "Verifizierung vorübergehend nicht verfügbar" : "Verification temporarily unavailable",
      de ? "Wir konnten deine Verifizierung gerade nicht starten. Versuche es später noch einmal."
        : "We couldn’t start your verification right now. Please try again later."],
  }[screen];
  const open = status === "pending" && waitingFor !== "provider";
  const startLabel = screen === "start" ? (de ? "Meine Identität bestätigen" : "Verify my identity")
    : open ? (de ? "Weiter" : "Continue")
    : (de ? "Erneut versuchen" : "Try again");
  const showActions = screen === "start" || screen === "retry" || screen === "unavailable" || screen === "continue"
    || (screen === "processing" && open);
  const poster = {
    start: null,
    continue: "identity-retry",
    processing: "identity-processing",
    verified: "identity-verified",
    retry: "identity-retry",
    preparing: "identity-processing",
    review: null,
    manual: null,
    consent: "identity-retry",
    personLimit: "identity-retry",
    dayLimit: "identity-retry",
    unavailable: "identity-retry",
  }[screen];
  const nothingElse = !didit && !stripeAvailable && !canSwitch;
  // Joining may not depend on agreeing to the automated comparison, so our own check is offered from the first screen.
  const showManual = screen === "consent" || screen === "start" || screen === "continue" || screen === "retry" || screen === "unavailable"
    || screen === "personLimit" || screen === "dayLimit";
  // Facts only: someone who prefers our own check must not feel they picked the wrong one.
  const recommended = screen === "start" || screen === "continue";
  const stillFailing = screen === "retry" && stripeAttempt && status === "inconclusive" && failure !== "cancelled";
  const manualPrimary = screen === "consent" || nothingElse;
  const backAction = screen === "review" || screen === "manual";
  const switchable = canSwitch && (showActions || screen === "processing" || screen === "preparing" || screen === "review");
  const consent = <label className={styles.consentRow}>
    <input type="checkbox" name="automatedMatching" value="yes" required />
    <span>{de ? "Ich willige ein, dass mein Selfie automatisch mit dem Foto auf meinem Ausweis verglichen wird."
      : "I agree to an automated comparison of my selfie with the photo on my ID."}</span>
  </label>;
  const automatic = <>
    {showActions && didit && <IdentityStartForm action="/api/id-check/didit-sandbox/start" lang={lang}
      label={startLabel} buttonClassName={screen === "processing" ? "btn btn-secondary w-full" : styles.primary}>
      {consent}
    </IdentityStartForm>}
    {showActions && stripeAvailable && <IdentityStartForm action="/api/id-check/stripe-sandbox/start" lang={lang}
      label={stripeAttempt || !didit ? startLabel : de ? "Andere Verifizierungsmethode nutzen" : "Use another verification method"}
      buttonClassName={didit || screen === "processing" ? "btn btn-secondary w-full" : styles.primary}>
      {consent}
    </IdentityStartForm>}
    {switchable && <details className={styles.switch} open={status === "inconclusive" || unavailable}>
      <summary>{de ? "Probleme mit dieser Verifizierung?" : "Having problems with this verification?"}</summary>
      <p className={styles.description}>{de
        ? "Kein Problem. Wir bringen dich zu einer anderen Verifizierungsmethode, die Stripe für uns durchführt. Du brauchst wieder deinen Ausweis und ein kurzes Selfie."
        : "No problem. We’ll take you to another verification method, run by Stripe. You’ll need your ID and a quick selfie again."}</p>
      <IdentityStartForm action="/api/id-check/stripe-sandbox/start" lang={lang}
        label={de ? "Mit der anderen Methode weiter" : "Continue with the other method"} buttonClassName="btn btn-secondary w-full">
        <input type="hidden" name="switch" value="yes" />
        {consent}
      </IdentityStartForm>
    </details>}
  </>;
  const teamCheck = <form action="/api/id-check/manual-review" method="post" className="pt-1">
    <input type="hidden" name="lang" value={lang} />
    <button type="submit" className={manualPrimary ? styles.primary : `${styles.primary} ${styles.secondary}`}>{de ? "Vom Team prüfen lassen" : "Ask our team to check"}</button>
  </form>;
  return <section className="onboarding-panel onboarding-centred" lang={lang} aria-labelledby="hosted-identity-heading">
      {(screen === "verified" || screen === "review" || (screen === "processing" && waitingFor === "provider")) && <HostedIdentityFinished />}
      {!backAction && <BackToSimbaCasa de={de} />}
      <div className={styles.art}>{poster
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={`/brand/application-journey/${poster}.png`} alt="" width={270} height={90} />
        : <ApplicationScene scene={backAction ? "waiting" : "identity"} />}</div>
      <div className={styles.content}>
        <h1 id="hosted-identity-heading" className={styles.heading}>{title}</h1>
        {screen === "unavailable"
          ? <RetroError>{description}</RetroError>
          : <p className={styles.description}>{description}</p>}
        {(showActions || showManual) && <PracticeIdNote de={de} />}
        {screen === "start" && (didit || stripe) && <div className={styles.requirements}>
          <h2>{de ? "Das brauchst du:" : "You’ll need:"}</h2>
          <ul>
            <li><span className={styles.icon} aria-hidden="true"><span className={styles.idIcon} /></span>{de ? "Ein gültiges Ausweisdokument" : "A valid identity document"}</li>
            <li><span className={styles.icon} aria-hidden="true"><span className={styles.selfieIcon} /></span>{de ? "Ein kurzes Selfie" : "A quick selfie"}</li>
          </ul>
        </div>}
        {(screen === "verified" || screen === "processing" || backAction) && <Link className={styles.primary} href={applicationHref}>
          {de ? "Zu meiner Bewerbung" : "View my application"}
        </Link>}
        {showManual && !manualPrimary ? <>
          <p className={styles.choose}>{de ? "Wähle, wie wir deinen Ausweis prüfen:" : "Choose how we check your ID:"}</p>
          <section className={styles.option} aria-labelledby="automatic-check">
            <div className={styles.optionTitle}>
              <h2 id="automatic-check">{de ? "Automatische Prüfung" : "Automatic check"}</h2>
              {recommended && <span className={styles.recommended}>{de ? "Empfohlen" : "Recommended"}</span>}
            </div>
            <p className={styles.description}>{recommended && (de ? "Meist in wenigen Minuten erledigt. " : "Usually done in a few minutes. ")}{de ? "Du machst beide Fotos auf der Seite unseres Partners." : "You take both photos on our partner’s page."}</p>
            {automatic}
          </section>
          <section className={styles.option} aria-labelledby="team-check">
            <h2 id="team-check">{de ? "Prüfung durch unser Team" : "Check by our team"}</h2>
            <p className={styles.description}>{stillFailing
              ? (de ? "Klappt es immer noch nicht?" : "Still not working?")
              : (de ? "Du möchtest keinen automatischen Abgleich?" : "Don’t want an automated comparison?")}{" "}
              {de ? "Schick uns beide Fotos und unser Team vergleicht sie selbst. Das dauert länger." : "Send us both photos and our team will compare them by eye. This takes longer."}</p>
            {teamCheck}
          </section>
        </> : <>
          {automatic}
          {showManual && teamCheck}
        </>}
        <div className={styles.footer}>
          <ContactUs context="identity" topic="technical" className={`v6-link action-text ${styles.help}`}
            label={de ? "Brauchst du Hilfe bei der Verifizierung?" : "Need help with verification?"} />
          <LegalLanguageSelector locale={lang} />
        </div>
      </div>
  </section>;
}
