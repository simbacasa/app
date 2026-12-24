import { ContactUs } from "@/components/contact-us";
import { joiningTaxNote } from "@/lib/membership-tax";
import { onboardingReturnPath } from "@/lib/onboarding-return";
import { onboardingReady } from "@/lib/onboarding-progress";
import { JoiningCheckoutForm } from "@/components/joining-checkout-form";
import Link from "next/link";
import { redirect } from "next/navigation";
import { communityActivationPending, eligibleForActivation } from "@/lib/community-activation-policy";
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
  const checkout = joiningCheckoutEnabled() && query.status !== "unavailable";
  const vatNote = joiningTaxNote(de ? "de" : "en");
  return <CommunityActivationWindow de={de}>
      <p>{de ? "Deine Bewerbung wurde angenommen. Schön, dass du da bist!" : "We're glad you're joining SimbaCasa. Just a few more steps and you're ready to go."}</p>
      {pending && <p role="status">{de ? "Die Zahlungsbestätigung steht noch aus. Lade diese Seite später erneut."
        : "The payment confirmation is still pending. Check this page again in a moment."}</p>}
      {query.status === "cancelled" && <p role="status">{de ? "Du kannst die Zahlung jederzeit fortsetzen." : "You can resume checkout whenever you’re ready."}</p>}
      {query.status === "amount" && <p role="status">{de ? "Wähle 0 € oder einen ganzen Eurobetrag von 1 € bis 1.000 €."
        : "Please choose €0 or a whole-euro amount from €1 to €1,000."}</p>}
      {query.status === "unavailable" && <ContactUs topic="account" context="activation" />}
      {query.status === "unavailable" && joiningCheckoutEnabled() &&
        <Link href={`/join/activate?${resume}`} className="v6-link">{de ? "Zahlung erneut versuchen" : "Try checkout again"}</Link>}
      {!pending && <section className="space-y-3 border-t border-petrol/20 pt-3 sm:space-y-4 sm:pt-4"
        aria-label={de ? "Einmaliger Beitrag" : "One-time contribution"}>
        {checkout ? <div className="space-y-1">
          <h2 className="font-serif text-2xl leading-tight text-petrol">
            {de ? "Ein kleiner Beitrag hilft viel." : "A little goes a long way."}
          </h2>
          <p>{de ? "Hilf uns, die Identitätsprüfung zu finanzieren und SimbaCasa weiterzuentwickeln."
            : "To help us cover verification costs and keep SimbaCasa running, we suggest a one-time contribution of €5."}</p>
          {!de && <p>Give what feels right for you.</p>}
        </div> : <p>{de ? "Beiträge sind gerade nicht möglich. Du kannst kostenlos beitreten."
          : "Contributions aren't available right now. You can join for free."}</p>}
        <JoiningCheckoutForm de={de} next={next} checkout={checkout} />
        {checkout && <p className="text-center text-sm italic text-ink-muted">
          {vatNote && (de ? "Alle Beträge enthalten die MwSt. " : "All amounts include VAT. ")}
          {de ? "Du kannst dein Profil kostenlos aktivieren. Eine Jahresmitgliedschaft zum Veröffentlichen ist separat." : "You can activate your profile for free. Annual publishing membership is separate."}
        </p>}
      </section>}
      <Link href={de ? "/?lang=de#noticeglobe-heading" : "/#noticeglobe-heading"} className="v6-link">{de ? "Weiter stöbern" : "Keep browsing"}</Link>
  </CommunityActivationWindow>;
}
