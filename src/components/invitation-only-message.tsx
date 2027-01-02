import Link from "next/link";
import { Mascot } from "./brand/mascot";
import { ReturnToInvitation } from "./kept-invitation";

export function InvitationOnlyMessage({ de, showSignIn }: { de: boolean; showSignIn: boolean }) {
  return (
    <section lang={de ? "de" : "en"} aria-labelledby="invitation-required"
      className="onboarding-panel onboarding-centred flex flex-col items-center text-center">
      <ReturnToInvitation />
      <Mascot pose="sit" className="mb-4 [--mascot-width:6.25rem] sm:mb-5 sm:[--mascot-width:8rem]" />
      <h1 id="invitation-required" className="v6-h1 max-w-[25ch] text-balance text-petrol">
        {de ? "SimbaCasa ist eine Community auf Einladung." : "SimbaCasa is an invitation-only community."}
      </h1>
      <p className="mt-4 max-w-[38ch] text-pretty text-body text-ink-muted">
        {de ? "Kennst du jemanden aus der Community? Bitte um eine Einladung."
          : "Know someone in the community? Ask them to invite you. If you’re in our Telegram group, sign in with that Telegram account."}
      </p>
      <Link href={de ? "/?lang=de&browse=1#noticeglobe-heading" : "/?browse=1#noticeglobe-heading"} className="btn btn-primary mt-6">
        {de ? "Unsere Welt entdecken" : "Discover our world"}
      </Link>
      {showSignIn && <Link href={de ? "/sign-in?lang=de" : "/sign-in"} className="v6-link action-text mt-2 inline-flex min-h-11 items-center">
        {de ? "Schon ein Konto? Anmelden" : "Already have an account? Sign in"}
      </Link>}
    </section>
  );
}
