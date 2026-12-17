import { joiningTaxNote } from "@/lib/membership-tax";
import { onboardingReturnPath } from "@/lib/onboarding-return";
import { onboardingReady } from "@/lib/onboarding-progress";
import { JoiningCheckoutForm } from "@/components/joining-checkout-form";
import Link from "next/link";
import { after } from "next/server";
import { onCommunityActivated } from "@/lib/bot";
import { redirect } from "next/navigation";
import { communityActivationPending, eligibleForActivation, launchWaiverAt } from "@/lib/community-activation-policy";
import { activateWaivedCommunityAccount, joiningCheckoutEnabled } from "@/lib/community-joining";
import { currentUser } from "@/lib/session";
import { CommunityActivationWindow } from "@/components/community-activation-window";

export default async function ActivateCommunity({ searchParams }: { searchParams: Promise<{ lang?: string; status?: string; next?: string }> }) {
  const [user, query] = await Promise.all([currentUser(), searchParams]);
  const de = query.lang === "de";
  if (!user) redirect(de ? "/sign-in?lang=de" : "/sign-in");
  const next = onboardingReturnPath(query.next) ?? onboardingReturnPath(user.onboardingReturnPath);
  const resume = new URLSearchParams({ ...(next ? { next } : {}), ...(de ? { lang: "de" } : {}) });
  let active = onboardingReady(user);
  const waived = !active && eligibleForActivation(user) && Boolean(launchWaiverAt(user));
  if (waived) {
    active = await activateWaivedCommunityAccount(user.id);
    if (active) after(() => onCommunityActivated(user.id));
    else redirect(`/join/activate?${resume}`); // A concurrent request already completed activation.
  }
  if (active) {
    return <CommunityActivationWindow de={de}>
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
  const vatNote = joiningTaxNote(de ? "de" : "en");
  return <CommunityActivationWindow de={de}>
      <p>{de ? "Mit dem einmaligen Beitrittsbeitrag von 5 € aktivierst du dein verifiziertes Profil und kannst andere Mitglieder kontaktieren."
        : "Your one-time €5 joining contribution activates your verified profile so you can connect with other members."}</p>
      {vatNote && <p className="text-sm text-ink-muted">{vatNote}</p>}
      <p className="text-sm">{de ? "Eine laufende Mitgliedschaft ist freiwillig." : "A recurring membership is optional."}</p>
      {pending && <p role="status">{de ? "Die Zahlungsbestätigung steht noch aus. Lade diese Seite später erneut."
        : "The payment confirmation is still pending. Check this page again in a moment."}</p>}
      {query.status === "cancelled" && <p role="status">{de ? "Du kannst die Zahlung jederzeit fortsetzen." : "You can resume checkout whenever you’re ready."}</p>}
      {joiningCheckoutEnabled() && !pending ? <JoiningCheckoutForm de={de} next={next} /> : !pending && <p role="status">{de ? "Die Zahlung ist vorübergehend nicht verfügbar." : "Checkout is temporarily unavailable."}</p>}
      <Link href={de ? "/?lang=de#noticeglobe-heading" : "/#noticeglobe-heading"} className="v6-link">{de ? "Weiter stöbern" : "Keep browsing"}</Link>
  </CommunityActivationWindow>;
}
