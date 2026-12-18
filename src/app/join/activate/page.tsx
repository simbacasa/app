import { ContactUs } from "@/components/contact-us";
import { joiningTaxNote } from "@/lib/membership-tax";
import { onboardingReturnPath } from "@/lib/onboarding-return";
import { onboardingReady } from "@/lib/onboarding-progress";
import { JoiningCheckoutForm } from "@/components/joining-checkout-form";
import Link from "next/link";
import { redirect } from "next/navigation";
import { communityActivationPending, eligibleForActivation, launchWaiverAt } from "@/lib/community-activation-policy";
import { joiningCheckoutEnabled } from "@/lib/community-joining";
import { currentUser } from "@/lib/session";
import { CommunityActivationWindow } from "@/components/community-activation-window";

export default async function ActivateCommunity({ searchParams }: { searchParams: Promise<{ lang?: string; status?: string; next?: string }> }) {
  const [user, query] = await Promise.all([currentUser(), searchParams]);
  const de = query.lang === "de";
  if (!user) {
    const resume = new URLSearchParams({ lang: de ? "de" : "en", ...(query.status ? { status: query.status } : {}) });
    const destination = onboardingReturnPath(query.next);
    if (destination) resume.set("next", destination);
    redirect(`/sign-in?${new URLSearchParams({ next: `/join/activate?${resume}` })}`);
  }
  const next = onboardingReturnPath(query.next) ?? onboardingReturnPath(user.onboardingReturnPath);
  const resume = new URLSearchParams({ ...(next ? { next } : {}), ...(de ? { lang: "de" } : {}) });
  if (onboardingReady(user)) {
    return <CommunityActivationWindow de={de} active>
      <p>{de ? "Dein Konto ist aktiv. Du kannst jetzt Wohnungsangebote entdecken und andere Mitglieder kontaktieren."
        : "Your account is active. You can now discover homes and contact other members."}</p>
      <Link href={next ?? (de ? "/explore?lang=de" : "/explore")} className="btn btn-primary">
        {de ? (next ? "Weiter" : "SimbaCasa entdecken") : (next ? "Continue" : "Explore SimbaCasa")}
      </Link>
    </CommunityActivationWindow>;
  }
  if (!communityActivationPending(user) && !user.isBanned && user.memberStatus === "member") redirect(`/verify?${resume}`);
  if (!eligibleForActivation(user)) redirect(`/join?${resume}`);
  const pending = query.status === "return" || query.status === "pending";
  const launch = Boolean(launchWaiverAt(user));
  const checkout = joiningCheckoutEnabled() && query.status !== "unavailable";
  const vatNote = joiningTaxNote(de ? "de" : "en");
  return <CommunityActivationWindow de={de} launch={launch}>
      {launch ? <>
        <p>{de ? "Deine Bewerbung wurde angenommen. Schön, dass du da bist!" : "Your application has been approved. We're happy to have you with us!"}</p>
        <p>{de ? "Während der Startphase ist der Beitritt kostenlos. Wenn du SimbaCasa unterstützen möchtest, kannst du 5 € beitragen."
          : "Joining is free during our launch. If you'd like to support SimbaCasa, you can contribute €5."}</p>
      </> : <p>{de ? "Sobald dein Beitrittsbeitrag bestätigt ist, wird dein verifiziertes Profil freigeschaltet."
        : "Once your joining contribution is confirmed, your verified profile will be active."}</p>}
      <div className="border border-petrol bg-paper px-4 py-3">
        <p className="font-serif text-3xl text-petrol">{de ? "5 €" : "€5"}</p>
        <p className="text-sm">{de ? "Einmaliger Beitrag" : "One-time contribution"}</p>
      </div>
      {vatNote && <p className="text-sm text-ink-muted">{vatNote}</p>}
      <p className="text-sm">{de ? "Eine Jahresmitgliedschaft zum Veröffentlichen ist separat." : "Annual publishing membership is separate."}</p>
      {pending && <p role="status">{de ? "Die Zahlungsbestätigung steht noch aus. Lade diese Seite später erneut."
        : "The payment confirmation is still pending. Check this page again in a moment."}</p>}
      {query.status === "cancelled" && <p role="status">{de ? "Du kannst die Zahlung jederzeit fortsetzen." : "You can resume checkout whenever you’re ready."}</p>}
      {!checkout && !pending && <p role="status">{de ? "Die Zahlung ist vorübergehend nicht verfügbar." : "Checkout is temporarily unavailable."}</p>}
      {!checkout && !pending && <ContactUs topic="account" context="activation" />}
      {(launch || (checkout && !pending)) && <JoiningCheckoutForm de={de} next={next} launch={launch} checkout={checkout && !pending} />}
      {query.status === "unavailable" && !pending && checkout === false &&
        <Link href={`/join/activate?${resume}`} className="v6-link">{de ? "Zahlung erneut versuchen" : "Try checkout again"}</Link>}
      <Link href={de ? "/?lang=de#noticeglobe-heading" : "/#noticeglobe-heading"} className="v6-link">{de ? "Weiter stöbern" : "Keep browsing"}</Link>
  </CommunityActivationWindow>;
}
