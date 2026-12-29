import { HostedIdentityWindow } from "@/components/hosted-identity-window";
import { ApplicationIdentityIntro, InvitationLanding } from "@/components/onboarding-intros";
import { ApplicationJourney } from "@/components/application-journey";
import { InvitationOnlyMessage } from "@/components/invitation-only-message";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JoinForm } from "@/components/join-form";
import { IdCheckForm } from "@/components/id-check-form";
import { AccountEmailForm } from "@/components/account-email-form";
import { ApplicationFollowupForm } from "@/components/application-followup-form";
import { ApplicationTransmission } from "@/components/v6/application-transmission";
import { CompletionBanner } from "@/components/v6/completion-banner";
import { ApplicationScene } from "@/components/v6/application-scene";
import { RetroError } from "@/components/v6/retro-error";
import { CommunityActivationActions, CommunityActivationWindow } from "@/components/community-activation-window";
import { MembershipPicker } from "@/components/membership-picker";
import { MembershipCelebration } from "@/components/v6/membership-celebration";
import { membershipCopy } from "@/lib/membership-copy";
import { JoiningPaymentStatus } from "@/components/joining-payment-status";
import { JoiningCheckoutForm, JoiningContributionIntro } from "@/components/joining-checkout-form";
import { ContactUs } from "@/components/contact-us";
import { WindowTitleBar } from "@/components/v6/window-title-bar";

const states = {
  invitation: ["You’ve been invited to SimbaCasa.", "Du bist zu SimbaCasa eingeladen.", "Connect Telegram to start your application.", "Verbinde Telegram, um deine Bewerbung zu starten.", "Connect Telegram", "Telegram verbinden"],
  regular: ["Personal application", "Deine Bewerbung"],
  identity: ["Confirm your identity", "Deine Identität bestätigen"],
  "identity-provider": ["Identity provider handoff", "Weiter zur Identitätsprüfung"],
  pending: ["Application received", "Bewerbung eingegangen"],
  "free-activation": ["Free activation", "Kostenlose Aktivierung"],
  "paid-activation": ["Joining contribution", "Beitrittsbeitrag"],
  "joining-processing": ["Joining payment pending", "Beitrittszahlung ausstehend"],
  "annual-selection": ["Annual membership selection", "Jahresmitgliedschaft auswählen"],
  "annual-processing": ["Annual payment pending", "Jahreszahlung ausstehend"],
  "annual-confirmed": ["Annual membership confirmed", "Jahresmitgliedschaft bestätigt"],
  "profile-active": ["Account activation", "Kontoaktivierung"],
  "pending-confirmed": ["Email confirmed · review pending", "E-Mail bestätigt · Prüfung läuft"],
  "approved-email": ["Your application was approved.", "Deine Bewerbung wurde angenommen.", "Confirm your email address to continue.", "Bestätige deine E-Mail-Adresse, um fortzufahren."],
  welcome: ["Welcome home, Alex!", "Willkommen, Alex!", "You’re now part of SimbaCasa.", "Du bist jetzt Teil von SimbaCasa.", "Explore the community", "SimbaCasa entdecken"],
  "no-invitation": ["SimbaCasa is an invitation-only community.", "SimbaCasa ist eine Community auf Einladung.", "Know someone in the community? Ask them to invite you.", "Kennst du jemanden aus der Community? Bitte um eine Einladung.", "Discover our world", "Unsere Welt entdecken"],
  "invalid-invitation": ["This invitation link doesn’t work.", "Dieser Einladungslink funktioniert nicht.", "Ask the person who invited you for a new link.", "Bitte die Person, die dich eingeladen hat, um einen neuen Link."],
  incomplete: ["Continue your application", "Bewerbung fortsetzen"],
  "telegram-retry": ["Telegram didn’t connect.", "Telegram konnte nicht verbunden werden.", "Your invitation is still here. You can try again.", "Deine Einladung ist noch da. Du kannst es erneut versuchen.", "Try Telegram again", "Telegram erneut verbinden"],
  "identity-retry": ["Please try again", "Bitte versuche es noch einmal", "We couldn’t confirm your identity from the last photos. You can send new ones.", "Wir konnten deine Identität anhand der letzten Fotos nicht bestätigen. Du kannst neue Fotos senden."],
  followup: ["A question about your application", "Eine Frage zu deiner Bewerbung"],
  rejected: ["Your application wasn’t approved.", "Deine Bewerbung wurde nicht angenommen.", "If you think this is a mistake, get in touch with the SimbaCasa team.", "Wenn du glaubst, dass ein Fehler vorliegt, melde dich gern bei uns."],
  "sign-in": ["Welcome back.", "Schön, dass du wieder da bist.", "Sign in with the Telegram account you already use.", "Melde dich mit deinem bisherigen Telegram-Konto an.", "Sign in with Telegram", "Mit Telegram anmelden"],
} as const;

export default async function OnboardingReview({ searchParams }: {
  searchParams: Promise<{ state?: string; lang?: string }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const params = await searchParams;
  const state = params.state && Object.hasOwn(states, params.state) ? params.state as keyof typeof states : "invitation";
  const de = params.lang === "de";
  const lang = de ? "de" : "en";
  const [enTitle, deTitle, enBody, deBody, enAction, deAction]: readonly string[] = states[state];
  const title = de ? deTitle : enTitle;
  const text = de ? deBody : enBody;
  const action = de ? deAction : enAction;
  const review = (key: string) => `/brand-lab/onboarding-review?state=${key}&lang=${lang}`;
  return <div data-focused-screen className="flex flex-1 flex-col" lang={lang}>
    <div className="mx-auto mb-4 flex w-[calc(100%-2rem)] max-w-[40rem] flex-wrap items-start justify-between gap-3 text-sm">
      <details>
        <summary className="v6-link min-h-9 cursor-pointer">{de ? "Vorschau auswählen" : "Choose a review state"}</summary>
        <nav className="grid gap-2 pb-2" aria-label="Design review">
          {Object.entries(states).map(([key, labels]) => <Link className="v6-link" key={key} href={review(key)} aria-current={key === state ? "page" : undefined}>{labels[de ? 1 : 0]}</Link>)}
        </nav>
      </details>
      <Link className="v6-link" href={`?state=${state}&lang=${de ? "en" : "de"}`}>{de ? "English" : "Deutsch"}</Link>
    </div>
    {state === "invitation" && !de ? <InvitationLanding inviter={null} signIn={<Link className="btn btn-primary" href={review("regular")}>Connect Telegram</Link>} signInAtDoor={<Link className="btn btn-primary" href={review("regular")}>Connect Telegram</Link>} /> :
      state === "identity" && !de ? <ApplicationIdentityIntro href={review("pending")} /> :
      state === "identity-provider" ? <div inert><HostedIdentityWindow
        choices={{ attempt: undefined, request: undefined, stripe: true, didit: true, canSwitch: false, limit: null }}
        german={de} unavailable={false} applicationHref={review("pending")} /></div> :
      state === "no-invitation" ? <InvitationOnlyMessage de={de} showSignIn /> :
      state === "pending" || state === "pending-confirmed" ? <ApplicationTransmission previewPlay={state === "pending"} de={de} identityConfirmed={state === "pending-confirmed"} identitySubmitted={state === "pending"} emailConfirmed={state === "pending-confirmed"} emailHref={state === "pending" ? review("approved-email") : undefined} /> :
      state === "annual-selection" ? <section className="onboarding-panel space-y-3">
        <h1 className="v6-h1">{membershipCopy[lang].title}</h1>
        <h2 className="v6-h2">{de ? "Wähle deinen Roar." : "Choose your roar."}</h2>
        <MembershipPicker editorial locale={lang} taxNote={de ? "Alle Beträge enthalten die jeweils geltende Mehrwertsteuer." : "All amounts include applicable VAT."} />
      </section> :
      state === "annual-processing" ? <section className="onboarding-panel onboarding-centred space-y-3 text-center">
        <h1 className="v6-h1">{de ? "Deine Mitgliedschaft" : "Your membership"}</h1>
        <p role="status">{membershipCopy[lang].processing}</p>
      </section> :
      state === "annual-confirmed" ? <MembershipCelebration onboarding locale={lang} periodEnd={new Date("2027-12-25T12:00:00Z")} cents={2000} /> :
      state === "free-activation" || state === "paid-activation" || state === "joining-processing" || state === "profile-active" ?
        <CommunityActivationWindow de={de} active={state === "profile-active"} centred={state === "profile-active" || state === "joining-processing"}>
          {state === "profile-active" ? <CommunityActivationActions de={de} /> :
            state === "joining-processing" ? <JoiningPaymentStatus de={de} /> : <div inert className="space-y-3">{state === "paid-activation" && <JoiningContributionIntro de={de} />}<JoiningCheckoutForm de={de} checkout={state === "paid-activation"} /></div>}
        </CommunityActivationWindow> :
      state === "followup" ? <div inert><ApplicationFollowupForm question={de ? "Was möchtest du über deine Pläne erzählen?" : "What would you like to tell us about your plans?"} requestedAt={new Date("2026-12-16T12:00:00Z")} de={de} retry={false} returnTo="join" /></div> :
      state === "regular" && !de ? <ApplicationJourney code={null} continueHref={review("identity")} profile={null} preview /> :
      state === "regular" || state === "incomplete" ? <div inert><JoinForm de={de} code={null} continueHref="/join" firstName="Alex" defaultApplication={state === "incomplete" ? { motivation: de ? "Ich suche einen Ort für einen längeren Besuch." : "I’m looking for somewhere to stay for a longer visit.", socialUrl: null } : null} /></div> :
        <section className="special-window border border-petrol bg-paper shadow-[3px_3px_0_var(--color-line-strong)]">
          <WindowTitleBar label="SimbaCasa" />
          {state === "invitation" && <ApplicationScene scene="invitation" />}
          {(state === "identity" || state === "identity-retry") && <ApplicationScene scene="identity" />}
          {state === "approved-email" && <ApplicationScene scene="email" />}
          {state === "welcome" && <CompletionBanner scene="welcome" locale={de ? "de" : "en"} />}
          <div className="space-y-4 p-5 sm:p-8">
            {(state === "identity" || state === "identity-retry") && <p className="font-retro text-sm">{de ? "Schritt 2 von 2 · Identität" : "Step 2 of 2 · Identity"}</p>}
            <h1 className="v6-h2 text-petrol">{title}</h1>
            {text && (state === "identity-retry" ? <RetroError>{text}</RetroError> : <p className="text-sm text-ink-muted">{text}</p>)}
            {state === "identity" || state === "identity-retry" ? <div inert><IdCheckForm de={de} backHref={review("regular")} next={review("pending")} /></div> : null}
            {state === "approved-email" && <div inert><AccountEmailForm pending="alex@example.invalid" de={de} /></div>}
            {state === "rejected" && <ContactUs topic="account" context="application"
              label={de ? "Kontaktiere uns" : "Contact us"} className="btn btn-primary" />}
            {action && <Link className="btn btn-primary" href={state === "welcome" ? "/#noticeglobe-heading" : review("regular")}>{action}</Link>}
          </div>
        </section>}
  </div>;
}
