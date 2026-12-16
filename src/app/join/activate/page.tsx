import { joiningTaxNote } from "@/lib/membership-tax";
import { onboardingReturnPath } from "@/lib/onboarding-return";
import { onboardingReady } from "@/lib/onboarding-progress";
import { JoiningCheckoutForm } from "@/components/joining-checkout-form";
import Link from "next/link";
import { redirect } from "next/navigation";
import { communityActivationPending, eligibleForActivation } from "@/lib/community-activation-policy";
import { joiningCheckoutEnabled } from "@/lib/community-joining";
import { currentUser } from "@/lib/session";
import { WindowTitleBar } from "@/components/v6/window-title-bar";

export default async function ActivateCommunity({ searchParams }: { searchParams: Promise<{ lang?: string; status?: string; next?: string }> }) {
  const [user, query] = await Promise.all([currentUser(), searchParams]);
  const de = query.lang === "de";
  if (!user) redirect(de ? "/sign-in?lang=de" : "/sign-in");
  const next = onboardingReturnPath(query.next) ?? onboardingReturnPath(user.onboardingReturnPath);
  const resume = new URLSearchParams({ ...(next ? { next } : {}), ...(de ? { lang: "de" } : {}) });
  if (next && onboardingReady(user)) redirect(next);
  if (!communityActivationPending(user) && !user.isBanned && user.memberStatus === "member") redirect(`/verify?${resume}`);
  const eligible = eligibleForActivation(user) && !user.communityLaunchWaivedAt;
  if (!eligible) redirect(`/join?${resume}`);
  const pending = query.status === "return" || query.status === "pending";
  const vatNote = joiningTaxNote(de ? "de" : "en");
  return <section data-focused-screen className="special-window mx-auto my-8 max-w-lg border border-petrol bg-paper">
    <WindowTitleBar label={de ? "Profil aktivieren" : "Activate your profile"} />
    <div className="space-y-4 p-5 sm:p-8">
      <h1 className="v6-h1">{de ? "Dein Antrag wurde angenommen!" : "Your application was approved!"}</h1>
      <p>{de ? "Mit dem einmaligen Beitrittsbeitrag von 7 € aktivierst du dein verifiziertes Profil und kannst andere Mitglieder kontaktieren."
        : "Your one-time €7 joining contribution activates your verified profile so you can connect with other members."}</p>
      {vatNote && <p className="text-sm text-ink-muted">{vatNote}</p>}
      <p className="text-sm">{de ? "Eine laufende Mitgliedschaft ist freiwillig." : "A recurring membership is optional."}</p>
      {pending && <p role="status">{de ? "Die Zahlungsbestätigung steht noch aus. Lade diese Seite später erneut."
        : "The payment confirmation is still pending. Check this page again in a moment."}</p>}
      {query.status === "cancelled" && <p role="status">{de ? "Du kannst die Zahlung jederzeit fortsetzen." : "You can resume checkout whenever you’re ready."}</p>}
      {joiningCheckoutEnabled() && !pending ? <JoiningCheckoutForm de={de} next={next} /> : !pending && <p role="status">{de ? "Die Zahlung ist vorübergehend nicht verfügbar." : "Checkout is temporarily unavailable."}</p>}
      <Link href={de ? "/?lang=de#noticeglobe-heading" : "/#noticeglobe-heading"} className="v6-link">{de ? "Weiter stöbern" : "Keep browsing"}</Link>
    </div>
  </section>;
}
