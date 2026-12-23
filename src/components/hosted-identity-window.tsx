import Link from "next/link";
import { ApplicationScene } from "@/components/v6/application-scene";
import { RetroError } from "@/components/v6/retro-error";
import { IdentityStartForm } from "@/components/identity-start-form";
import styles from "./hosted-identity-window.module.css";
import { ContactUs } from "@/components/contact-us";
import { BackToSimbaCasa } from "@/components/v6/back-link";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { LegalLanguageSelector } from "@/components/legal-language-selector";
import { stripeIdentityProvider } from "@/lib/hosted-identity-policy";
import type { identitySandboxChoices } from "@/lib/identity-sandbox-routing";

type Choices = Awaited<ReturnType<typeof identitySandboxChoices>>;

export function HostedIdentityWindow({ choices, german, unavailable, applicationHref }: {
  choices: Choices; german: boolean; unavailable: boolean; applicationHref: string;
}) {
  const { attempt, request, stripe, didit, canSwitch } = choices;
  const de = german;
  const lang = de ? "de" : "en";
  const expired = !!attempt && attempt.status === "pending" && attempt.expiresAt <= new Date();
  const status = expired ? "expired" : attempt?.status;
  const failure = attempt?.failureReason;
  const manual = Boolean(request?.manualRequestedAt);
  const stripeAttempt = attempt?.provider === stripeIdentityProvider;
  const cleanup = Boolean(attempt?.evidenceCleanupQueuedAt && !attempt.evidenceCleanupCompletedAt);
  const retry = status === "expired" || status === "inconclusive";
  const stripeResume = stripeAttempt && attempt && status === "inconclusive" && !cleanup
    && !attempt?.evidenceCleanupQueuedAt && Boolean(attempt?.hostedStartKey)
    && attempt.expiresAt > new Date() && (failure === "retryable" || failure === "unsupported-document");
  const stripeAvailable = stripe && !cleanup && (!stripeAttempt || !retry
    || stripeResume || Boolean(attempt?.evidenceCleanupCompletedAt) || failure === "cancelled");
  const preparing = retry && cleanup && !didit && !stripeAvailable
    && Boolean(stripeAttempt || (request?.fallbackReason && request.fallbackAttemptId === attempt?.id));
  const screen = manual ? "manual"
    : status === "verified" ? "verified"
    : failure === "human-review" ? "review"
    : failure === "consent-declined" ? "consent"
    : status === "pending" ? "processing"
    : preparing ? "preparing"
    : unavailable ? "unavailable"
    : retry ? "retry"
    : "start";
  const retryMessage = failure === "cancelled"
    ? (de ? "Deine Verifizierung wurde unterbrochen." : "Your verification was interrupted.")
    : status === "expired"
    ? (de ? "Deine Verifizierungssitzung ist abgelaufen." : "Your verification session has expired.")
    : failure === "unsupported-document"
    ? (de ? "Dieses Dokument wird nicht unterstützt. Versuche es mit einem anderen Ausweisdokument oder frage eine manuelle Prüfung an."
      : "This document isn’t supported. Please try another identity document or request manual verification.")
    : (de ? "Wir konnten deine Identität nicht bestätigen." : "We couldn’t complete your identity check.");

  const [title, description] = {
    start: [de ? "Deine Identität bestätigen" : "Verify your identity",
      de ? "Ein bisschen Vertrauen macht viel aus. Damit SimbaCasa eine sichere Gemeinschaft bleibt, bitten wir alle, ihre Identität zu bestätigen."
        : "A little trust goes a long way. To keep SimbaCasa a safe community, we ask everyone to verify their identity."],
    processing: [de ? "Wir prüfen deine Identität." : "We’re checking your identity.",
      de ? "Du musst im Moment nichts weiter tun." : "You don’t need to do anything else right now."],
    verified: [de ? "Deine Identität ist bestätigt." : "Identity verified",
      de ? "Deine Bewerbung ist bei uns. Sobald wir sie geprüft haben, melden wir uns bei dir auf Telegram."
        : "Your application is with us. We’ll be in touch on Telegram once we’ve had a chance to review it."],
    preparing: [de ? "Wir bereiten deinen nächsten Versuch vor." : "We’re preparing your next attempt.",
      de ? "Schau in Kürze wieder vorbei oder frage eine manuelle Prüfung an." : "Please check back shortly, or request manual verification."],
    retry: [de ? "Versuchen wir es noch einmal." : "Let’s try that again.", retryMessage],
    review: [de ? "Wir schauen genauer hin." : "We’ll take a closer look.",
      de ? "Unser Team muss deine Verifizierung prüfen. Wir melden uns, sobald es Neuigkeiten gibt."
        : "Our team needs to review your verification. We’ll let you know when there’s an update."],
    manual: [de ? "Wir melden uns bei dir." : "We’ll be in touch.",
      de ? "Deine Anfrage für eine manuelle Prüfung ist angekommen. Wir melden uns mit den nächsten Schritten."
        : "Your request for manual verification has been received. We’ll let you know about the next steps."],
    consent: [de ? "Du hast die Wahl." : "You can choose manual verification.",
      de ? "Wenn du keinen automatisierten Abgleich möchtest, kannst du eine manuelle Prüfung anfragen."
        : "If you’d prefer to skip automated matching, you can request a manual check."],
    unavailable: [de ? "Verifizierung vorübergehend nicht verfügbar" : "Verification temporarily unavailable",
      de ? "Wir konnten deine Verifizierung gerade nicht starten. Versuche es später noch einmal oder frage eine manuelle Prüfung an."
        : "We couldn’t start your verification right now. Please try again later or request manual verification."],
  }[screen];
  const startLabel = screen === "start" ? (de ? "Meine Identität bestätigen" : "Verify my identity")
    : (de ? "Erneut versuchen" : "Try again");
  const showActions = screen === "start" || screen === "retry" || screen === "unavailable";
  const poster = {
    start: null,
    processing: "identity-processing",
    verified: "identity-verified",
    retry: "identity-retry",
    preparing: "identity-processing",
    review: null,
    manual: null,
    consent: "identity-retry",
    unavailable: "identity-retry",
  }[screen];
  const showManual = showActions || screen === "consent" || screen === "preparing";
  const manualPrimary = showManual && (!showActions || (!didit && !stripeAvailable));
  const backAction = screen === "review" || screen === "manual";
  const switchable = canSwitch && (showActions || screen === "processing" || screen === "preparing");
  const consent = <label className={styles.consentRow}>
    <input type="checkbox" name="automatedMatching" value="yes" required />
    <span>{de ? "Ich willige ein, dass mein Selfie automatisch mit dem Foto auf meinem Ausweis verglichen wird."
      : "I agree to an automated comparison of my selfie with the photo on my ID."}</span>
  </label>;
  return <div className="mx-auto w-full max-w-[510px] px-3 pt-3 pb-8 sm:px-[18px] sm:pt-8" lang={lang}>
    {!backAction && <BackToSimbaCasa de={de} />}
    <section className={`special-window ${styles.window}`} aria-labelledby="hosted-identity-heading">
      <WindowTitleBar label={de ? "Deine Bewerbung" : "Your application"} className={styles.titleBar}
        action={<span className="shrink-0 font-retro text-base sm:text-lg">{de ? "Schritt 2 von 2" : "Step 2 of 2"}</span>} />
      <div className={styles.art}>{poster
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={`/brand/application-journey/${poster}.png`} alt="" width={270} height={90} />
        : <ApplicationScene scene={backAction ? "waiting" : "identity"} />}</div>
      <div className={styles.content}>
        <h1 id="hosted-identity-heading" className={styles.heading}>{title}</h1>
        {screen === "unavailable"
          ? <RetroError>{description}</RetroError>
          : <p className={styles.description}>{description}</p>}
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
        {showActions && didit && <IdentityStartForm action="/api/id-check/didit-sandbox/start" lang={lang}
          label={startLabel} buttonClassName={styles.primary} />}
        {showActions && stripeAvailable && <IdentityStartForm action="/api/id-check/stripe-sandbox/start" lang={lang}
          label={stripeAttempt || !didit ? startLabel : de ? "Andere Verifizierungsmethode nutzen" : "Use another verification method"}
          buttonClassName={didit ? "btn btn-secondary w-full" : styles.primary}>
          {consent}
        </IdentityStartForm>}
        {switchable && <details className={styles.switch}>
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
        {showManual && <form action="/api/id-check/manual-review" method="post">
          <input type="hidden" name="lang" value={lang} />
          <button type="submit" className={manualPrimary ? styles.primary : "v6-link min-h-11"}>{de ? "Manuelle Prüfung anfragen" : "Request manual verification"}</button>
        </form>}
        <ContactUs context="identity" topic="technical" className={`v6-link ${styles.help}`}
          label={de ? "Brauchst du Hilfe bei der Verifizierung?" : "Need help with verification?"} />
        <LegalLanguageSelector locale={lang} />
      </div>
    </section>
  </div>;
}
