import { ContactUs } from "@/components/contact-us";
import { cookies } from "next/headers";
import { HostedIdentityWindow } from "@/components/hosted-identity-window";
import { identitySandboxChoices, identitySandboxTester } from "@/lib/identity-sandbox-routing";
import { stripeIdentityProvider } from "@/lib/hosted-identity-policy";
import { stripeIdentitySandboxConfig } from "@/lib/stripe-identity-sandbox";
import { settleVerifiedIdentity } from "@/lib/identity-provider";
import { syncStripeIdentity } from "@/lib/stripe-identity-events";
import { LegalLanguageSelector } from "@/components/legal-language-selector";
import { ApplicationFollowupForm } from "@/components/application-followup-form";
import { communityActivationPending, eligibleForActivation } from "@/lib/community-activation-policy";
import { accountEmailNeeded } from "@/lib/onboarding-progress";
import { CompletionBanner } from "@/components/v6/completion-banner";
import { ApplicationTransmission } from "@/components/v6/application-transmission";
import { BackToSimbaCasa } from "@/components/v6/back-link";
import { RetroError } from "@/components/v6/retro-error";
import { ID_UPLOAD_UNAVAILABLE, idPhotoUploadsAvailable } from "@/lib/id-photo-storage";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { canSubmitIdentity } from "@/lib/onboarding-progress";
import { IdCheckForm } from "@/components/id-check-form";
import { onboardingReturnPath } from "@/lib/onboarding-return";
import { ApplicationScene } from "@/components/v6/application-scene";
import { WindowTitleBar } from "@/components/v6/window-title-bar";

export const dynamic = "force-dynamic";
export const metadata = { title: "Identification · SimbaCasa" };

export default async function VerifyPage({ searchParams }: {
  searchParams: Promise<{ next?: string; lang?: string; followup?: string; sandbox?: string; stripeReturn?: string }>;
}) {
  const query = await searchParams;
  const requested = onboardingReturnPath(query.next);
  const de = (query.lang ?? (query.stripeReturn === "1" ? (await cookies()).get("simbacasa-identity-lang")?.value : undefined)) === "de";
  const language: Record<string, string> = de ? { lang: "de" } : {};
  const user = await currentUser();
  if (!user) {
    const verifyParams = new URLSearchParams({ ...(requested ? { next: requested } : {}), ...language });
    const statusPath = verifyParams.size ? `/verify?${verifyParams}` : "/verify";
    redirect(`/sign-in?${new URLSearchParams({ next: statusPath, ...language })}`);
  }
  const next = requested ?? onboardingReturnPath(user.onboardingReturnPath) ?? "/";
  if (eligibleForActivation(user)) redirect(`/join/activate?${new URLSearchParams({ next, ...language })}`);
  const join = `/join?${new URLSearchParams({ next, ...language })}`;
  if (!canSubmitIdentity(user)) redirect(join);
  const verified = user.idCheckStatus === "verified";
  const verificationLink = `/account-email?${new URLSearchParams({ next, ...language })}`;
  const verifyEmail = accountEmailNeeded(user);
  if (verified && verifyEmail && user.memberStatus === "member") redirect(verificationLink);
  if (verified && (communityActivationPending(user) || !user.onboardingCompletedAt || user.memberStatus !== "member" || user.isBanned)) redirect(join);
  if (verified) {
    const destination = next === "/" ? "/explore" : next;
    const label = /^\/listing\//.test(destination) ? "Back to the home"
      : /^\/requests\/new(?:[?#]|$)/.test(destination) ? "Continue to your search post"
      : next === "/" ? "Explore the community" : "Pick up where you left off";
    return (
      <div className="mx-auto max-w-xl px-5 pt-10 pb-12 sm:pt-16">
        <section className="special-window v6-moment shadow-[3px_3px_0_var(--color-line-strong)]" aria-labelledby="application-approved">
          <WindowTitleBar label={de ? "Bewerbung angenommen" : "Application approved"} />
          <CompletionBanner key={user.idCheckedAt?.getTime()} scene="welcome" locale={de ? "de" : "en"} approvalStamp={user.idCheckedAt?.getTime()} />
          <div className="px-5 py-6 sm:p-8">
            <h1 id="application-approved" className="v6-h1">{de ? `Willkommen${user.name?.trim() ? `, ${user.name.trim().split(/\s+/)[0]}` : ""}!` : `Welcome home${user.name?.trim() ? `, ${user.name.trim().split(/\s+/)[0]}` : ""}!`}</h1>
            <p className="mt-3 text-body text-ink-muted">{de ? "Willkommen bei SimbaCasa. Du kannst jetzt andere Mitglieder kontaktieren." : "Welcome to SimbaCasa. You can now message other members."}</p>
            <Link href={destination} className="btn btn-primary mt-5">{de ? (next === "/" ? "SimbaCasa entdecken" : "Weiter") : label}</Link>
          </div>
        </section>
      </div>
    );
  }
  const withdrawal = (
    <form action="/api/id-check/withdraw" method="post" className="mt-3">
      <input type="hidden" name="lang" value={de ? "de" : "en"} />
      <button type="submit" className="v6-link min-h-11 text-sm">
        {de ? "Identitätsnachweise zurückziehen" : "Withdraw identity evidence"}
      </button>
    </form>
  );
  const pending = user.idCheckStatus === "submitted";
  if (pending && user.memberStatus === "pending" && user.applicationFollowupRequestedAt && !user.applicationFollowupAnsweredAt) {
    return <>
      <ApplicationFollowupForm question={user.applicationFollowupQuestion}
        requestedAt={user.applicationFollowupRequestedAt} de={de} retry={query.followup === "retry"} returnTo="verify" />
      <div className="mx-auto max-w-xl px-5 pb-8">{withdrawal}</div>
    </>;
  }
  if (pending) {
    return (
      <div className="mx-auto max-w-xl px-5 pt-10 pb-12 sm:pt-16">
        <BackToSimbaCasa de={de} />
        <ApplicationTransmission de={de} emailConfirmed={Boolean(user.accountEmailVerifiedAt)} emailHref={verifyEmail ? verificationLink : undefined} />
        {withdrawal}
      </div>
    );
  }
  if (identitySandboxTester(user.id)) {
    let choices = await identitySandboxChoices(user.id);
    if (query.stripeReturn === "1" && choices.attempt?.provider === stripeIdentityProvider && !choices.attempt.evidenceCleanupQueuedAt) {
      const config = stripeIdentitySandboxConfig();
      if (config?.scope === choices.attempt.providerApplicationId) {
        try {
          await syncStripeIdentity(config, choices.attempt.sessionRef, `return-${Date.now()}`);
          choices = await identitySandboxChoices(user.id);
        } catch { /* The authenticated webhook or worker can reconcile later. */ }
      }
    }
    if (choices.attempt?.status === "verified" && await settleVerifiedIdentity(user.id)) redirect(join);
    return <HostedIdentityWindow choices={choices} german={de} applicationHref={`/join?${new URLSearchParams({ next, ...language, step: "status" })}`} unavailable={query.sandbox === "unavailable"} />;
  }
  const showUpload = idPhotoUploadsAvailable();
  return (
    <div className="mx-auto max-w-2xl px-5 pt-6 pb-10 sm:pt-12">
      <BackToSimbaCasa de={de} />
      <section className="special-window border border-petrol-deep bg-paper shadow-[3px_3px_0_var(--color-line-strong)]" aria-labelledby="identity-check-heading">
        <WindowTitleBar label="SimbaCasa" />
        {showUpload && <ApplicationScene scene="identity" />}
        <div className="px-4 py-4 sm:p-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="font-retro text-sm">{de ? "Schritt 2 von 2 · Identität" : "Step 2 of 2 · Identity"}</p>
            <LegalLanguageSelector locale={de ? "de" : "en"} />
          </div>
          <h1 id="identity-check-heading" className="v6-h1">{de ? "Deine Identität bestätigen" : "Confirm your identity"}</h1>
          <p className="mt-3 max-w-prose text-body text-ink-muted">
            {de ? "Wir prüfen die Identität aller Mitglieder, damit du weißt, mit wem du in Kontakt bist. Nur das SimbaCasa-Team sieht dein Ausweisfoto und Selfie. Beide bleiben privat."
              : "We check everyone’s identity so you know who you’re connecting with. Only the SimbaCasa team can see your ID photo and selfie. Both stay private."}
          </p>
          {!showUpload && (
            <Link href="/legal#id-photos" className="v6-link mt-1 inline-flex min-h-11 items-center text-sm">
              {de ? "So gehen wir mit deinen Fotos und deinem Ausweis um" : "How we handle your photos / ID"}
            </Link>
          )}

          <div className="mt-4">
            {user.idCheckStatus === "rejected" && (
              <RetroError title={de ? "Bitte versuche es noch einmal" : "Please try again"} className="mb-4">
                {de ? "Wir konnten deine Identität anhand der letzten Fotos nicht bestätigen. Du kannst neue Fotos senden." : "We couldn’t confirm your identity from the last photos. You can send new ones."}
              </RetroError>
            )}
            {showUpload ? <IdCheckForm backHref={user.onboardingCompletedAt ? next : `${join}&step=profile`} next={next} de={de} /> : (
              <RetroError title="Upload unavailable">{ID_UPLOAD_UNAVAILABLE}</RetroError>
            )}
            {(!showUpload || user.idCheckStatus === "rejected") && <ContactUs topic="technical" context="identity" email={user.accountEmail} />}
          </div>
        </div>
      </section>
    </div>
  );
}
