import { ContactUs } from "@/components/contact-us";
import { TelegramGroupInvite } from "@/components/telegram-group-invite";
import { joiningTaxNote } from "@/lib/membership-tax";
import { joiningWelcomeCookie, onboardingReturnPath } from "@/lib/onboarding-return";
import { onboardingEntryPath, onboardingReady } from "@/lib/onboarding-progress";
import { JoiningPaymentStatus } from "@/components/joining-payment-status";
import { JoiningCheckoutForm, JoiningContributionIntro } from "@/components/joining-checkout-form";
import { PageLink as Link } from "@/components/v6/page-navigation-loading";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { ConsumeJoiningWelcome } from "@/components/consume-joining-welcome";
import { eligibleForActivation } from "@/lib/community-activation-policy";
import { joiningCheckoutEnabled, joiningPaymentFailed } from "@/lib/community-joining";
import { currentUser } from "@/lib/session";
import { CommunityActivationActions, CommunityActivationWindow } from "@/components/community-activation-window";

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
    const fromActivation = query.status === "activated" || query.status === "return" || query.status === "pending";
    if (!fromActivation || !user.communityActivatedAt || (await cookies()).get(joiningWelcomeCookie)?.value !== user.id) {
      redirect(onboardingReturnPath(query.next) ?? "/explore");
    }
    return <CommunityActivationWindow de={de} active>
      <ConsumeJoiningWelcome />
      <CommunityActivationActions de={de} next={next} />
      <TelegramGroupInvite user={user} />
    </CommunityActivationWindow>;
  }
  if (!eligibleForActivation(user)) redirect(onboardingEntryPath(user, next, de));
  const returned = query.status === "return" || query.status === "pending";
  const failed = returned && await joiningPaymentFailed(user.id);
  const pending = returned && !failed;
  const checkout = joiningCheckoutEnabled() && query.status !== "unavailable";
  const vatNote = joiningTaxNote(de ? "de" : "en");
  return <CommunityActivationWindow de={de} centred={pending}>
      {pending && <JoiningPaymentStatus de={de} />}
      {failed && <p role="status">{de ? "Deine Zahlung hat nicht geklappt. Du kannst es noch einmal versuchen oder ohne Beitrag beitreten."
        : "Your payment didn’t go through. You can try again or join without contributing."}</p>}
      {query.status === "cancelled" && <p role="status">{de ? "Du kannst die Zahlung jederzeit fortsetzen." : "You can resume checkout whenever you’re ready."}</p>}
      {query.status === "amount" && <p role="status">{de ? "Wähle 0 € oder einen ganzen Eurobetrag von 1 € bis 1.000 €."
        : "Please choose €0 or a whole-euro amount from €1 to €1,000."}</p>}
      {query.status === "unavailable" && <div className="flex flex-wrap items-center gap-x-6">
        {joiningCheckoutEnabled() && <Link href={`/join/activate?${resume}`} className="v6-link action-text inline-flex min-h-11 items-center">
          {de ? "Zahlung erneut versuchen" : "Try checkout again"}</Link>}
        <ContactUs topic="account" context="activation" />
      </div>}
      {!pending && <section className="space-y-3 border-t border-petrol/20 pt-3 sm:space-y-4 sm:pt-4"
        aria-label={de ? "Einmaliger Beitrag" : "One-time contribution"}>
        {checkout ? <JoiningContributionIntro de={de} /> : <p>{de ? "Eine Zahlung ist gerade nicht möglich. Du kannst ohne Beitrag beitreten."
          : "Payments are unavailable right now. You can still join without contributing."}</p>}
        <JoiningCheckoutForm de={de} next={next} checkout={checkout} />
        {checkout && <p className="text-center text-sm italic text-ink-muted">
          {vatNote && (de ? "Alle Beträge enthalten die MwSt. " : "All amounts include VAT. ")}
          {de ? "Du kannst dein Profil kostenlos aktivieren. Eine Jahresmitgliedschaft zum Veröffentlichen ist separat." : "You can activate your profile for free. Annual publishing membership is separate."}
        </p>}
      </section>}
      <Link href={de ? "/?lang=de&browse=1#noticeglobe-heading" : "/?browse=1#noticeglobe-heading"} className="v6-link">{de ? "Weiter stöbern" : "Keep browsing"}</Link>
  </CommunityActivationWindow>;
}
