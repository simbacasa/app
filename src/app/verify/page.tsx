import { ApplicationFollowupForm } from "@/components/application-followup-form";
import { eligibleForActivation } from "@/lib/community-activation-policy";
import { accountEmailNeeded } from "@/lib/onboarding-progress";
import { CompletionBanner } from "@/components/v6/completion-banner";
import { ApplicationTransmission } from "@/components/v6/application-transmission";
import { BackLink } from "@/components/v6/back-link";
import { RetroError } from "@/components/v6/retro-error";
import { Notification } from "@/components/v6/notification";
import { ID_UPLOAD_UNAVAILABLE, idPhotoUploadsAvailable } from "@/lib/id-photo-storage";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { canSubmitIdentity } from "@/lib/onboarding-progress";
import { IdCheckForm } from "@/components/id-check-form";
import { onboardingReturnPath } from "@/lib/onboarding-return";
import { WindowTitleBar } from "@/components/v6/window-title-bar";

export const dynamic = "force-dynamic";
export const metadata = { title: "Identification · SimbaCasa" };

export default async function VerifyPage({ searchParams }: {
  searchParams: Promise<{ next?: string; lang?: string; followup?: string }>;
}) {
  const query = await searchParams;
  const requested = onboardingReturnPath(query.next);
  const de = query.lang === "de";
  const language: Record<string, string> = de ? { lang: "de" } : {};
  const user = await currentUser();
  if (!user) {
    const verifyParams = new URLSearchParams({ ...(requested ? { next: requested } : {}), ...language });
    const statusPath = verifyParams.size ? `/verify?${verifyParams}` : "/verify";
    redirect(`/sign-in?${new URLSearchParams({ next: statusPath, ...language })}`);
  }
  if (eligibleForActivation(user)) redirect(de ? "/join/activate?lang=de" : "/join/activate");
  const next = requested ?? onboardingReturnPath(user.onboardingReturnPath) ?? "/";
  const join = `/join?${new URLSearchParams({ next, ...language })}`;
  if (!canSubmitIdentity(user)) redirect(join);
  const verified = user.idCheckStatus === "verified";
  const verificationLink = de ? "/account-email?lang=de" : "/account-email";
  const verifyEmail = accountEmailNeeded(user);
  if (verified && verifyEmail && user.memberStatus === "member") redirect(verificationLink);
  if (verified && (!user.onboardingCompletedAt || user.memberStatus !== "member" || user.isBanned)) redirect(join);
  if (verified) {
    const destination = next === "/" ? "/explore" : next;
    const label = /^\/listing\//.test(destination) ? "Back to the home"
      : /^\/requests\/new(?:[?#]|$)/.test(destination) ? "Continue to your search post"
      : next === "/" ? "Explore SimbaCasa" : "Pick up where you left off";
    return (
      <div className="mx-auto max-w-xl px-5 pt-10 pb-12 sm:pt-16">
        <section className="special-window v6-moment shadow-[3px_3px_0_var(--color-line-strong)]" aria-labelledby="application-approved">
          <WindowTitleBar label={de ? "Bewerbung angenommen" : "Application approved"} />
          <CompletionBanner key={user.idCheckedAt?.getTime()} scene="welcome" approvalStamp={user.idCheckedAt?.getTime()} />
          <div className="px-5 py-6 sm:p-8">
            <h1 id="application-approved" className="v6-h1">{de ? "Du bist dabei!" : "You’re in!"}</h1>
            <p className="mt-3 text-body text-ink-muted">{de ? "Willkommen bei SimbaCasa. Du kannst jetzt andere Mitglieder kontaktieren." : "Welcome to SimbaCasa. You can now message other members."}</p>
            <Link href={destination} className="btn btn-primary mt-5">{de ? (next === "/" ? "SimbaCasa entdecken" : "Weiter") : label}</Link>
            <Link href={de ? "/membership?lang=de" : "/membership"} className="v6-link mt-3 block">{de ? "Mitgliedschaft entdecken" : "Explore Membership"}</Link>
          </div>
        </section>
      </div>
    );
  }
  const rulesHref = !user.onboardingCompletedAt && user.houseRulesAcceptedAt ? `${join}&step=rules` : null;
  const pending = user.idCheckStatus === "submitted";
  if (pending && user.memberStatus === "pending" && user.applicationFollowupRequestedAt && !user.applicationFollowupAnsweredAt) {
    return <ApplicationFollowupForm question={user.applicationFollowupQuestion}
      requestedAt={user.applicationFollowupRequestedAt} de={de} retry={query.followup === "retry"} returnTo="verify" />;
  }
  if (pending) {
    return (
      <div className="mx-auto max-w-xl px-5 pt-10 pb-12 sm:pt-16">
        <ApplicationTransmission de={de} />
        {verifyEmail && <Link className="v6-link mt-2 inline-flex min-h-11 items-center text-sm" href={verificationLink}>
          {de ? "Konto-E-Mail bestätigen" : "Confirm your account email"}
        </Link>}
      </div>
    );
  }
  const emailFirst = user.communityActivationRequired && verifyEmail;
  const showUpload = idPhotoUploadsAvailable() && !emailFirst;
  return (
    <div className="mx-auto max-w-2xl px-5 pt-6 pb-10 sm:pt-12">
      {!showUpload && <div className="mb-3"><BackLink href={rulesHref ?? "/explore"} /></div>}
      <h1 className="v6-h1">{de ? "Identitätsprüfung" : "Identification"}</h1>
      {verifyEmail && !emailFirst && <Link className="v6-link inline-flex min-h-11 items-center text-sm" href={verificationLink}>
        {de ? "Konto-E-Mail bestätigen" : "Confirm your account email"}
      </Link>}
      <p className="mt-3 max-w-prose text-body text-ink-muted">
        Your ID photo and selfie stay private. Only SimbaCasa admins can see them to check your identity.
        We don’t share them with other members or publish them on your profile.
      </p>
      {!showUpload && (
        <Link href="/privacy#id-photos" className="v6-link mt-1 inline-flex min-h-11 items-center text-sm">
          How we handle your ID photos
        </Link>
      )}

      <div className="mt-4">
        {user.idCheckStatus === "rejected" && (
          <RetroError title="ID check unsuccessful" className="mb-4">
            The admins couldn&apos;t confirm your ID from the last photos. You
            can send new ones.
          </RetroError>
        )}
        {showUpload ? <IdCheckForm backHref={rulesHref ?? "/explore"} next={next} /> : emailFirst ? (
          <Notification tone="action" title={de ? "Zuerst deine E-Mail bestätigen" : "Confirm your email first"}
            action={<Link href={verificationLink} className="btn btn-primary">{de ? "E-Mail bestätigen" : "Confirm email"}</Link>}>
            {de ? "Bestätige deine Konto-E-Mail, dann kannst du hier deinen Ausweis hochladen."
              : "Once you’ve confirmed your account email, you can add your ID here."}
          </Notification>
        ) : (
          <RetroError title="Upload unavailable">{ID_UPLOAD_UNAVAILABLE}</RetroError>
        )}
      </div>

    </div>
  );
}
