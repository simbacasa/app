import { CompletionBanner, CompletionBody } from "@/components/v6/completion-banner";
import { BackLink } from "@/components/v6/back-link";
import { RetroError } from "@/components/v6/retro-error";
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
  searchParams: Promise<{ next?: string }>;
}) {
  const requested = onboardingReturnPath((await searchParams).next);
  const user = await currentUser();
  if (!user) {
    const statusPath = requested ? `/verify?${new URLSearchParams({ next: requested })}` : "/verify";
    redirect(`/sign-in?${new URLSearchParams({ next: statusPath })}`);
  }
  const next = requested ?? onboardingReturnPath(user.onboardingReturnPath) ?? "/";
  const join = `/join?${new URLSearchParams({ next })}`;
  if (!canSubmitIdentity(user)) redirect(join);
  const verified = user.idCheckStatus === "verified";
  if (verified && !user.onboardingCompletedAt) redirect(join);
  if (verified) {
    const destination = next === "/" ? "/explore" : next;
    const label = /^\/listing\//.test(destination) ? "Back to the home"
      : /^\/requests\/new(?:[?#]|$)/.test(destination) ? "Continue to your search post"
      : next === "/" ? "Explore SimbaCasa" : "Pick up where you left off";
    return (
      <div className="mx-auto max-w-xl px-5 pt-10 pb-12 sm:pt-16">
        <section className="v6-moment shadow-[3px_3px_0_var(--color-line-strong)]" aria-labelledby="application-approved">
          <WindowTitleBar label="Application approved" />
          <div className="px-5 py-6 sm:p-8">
            <h1 id="application-approved" className="v6-h1">You’re in!</h1>
            <p className="mt-3 text-body text-ink-muted">Welcome to SimbaCasa. You can now message other members.</p>
            <Link href={destination} className="btn btn-primary mt-5">{label}</Link>
            <Link href="/membership" className="v6-link mt-3 block">Explore monthly membership</Link>
          </div>
        </section>
      </div>
    );
  }
  const rulesHref = !user.onboardingCompletedAt && user.houseRulesAcceptedAt ? `${join}&step=rules` : null;
  const pending = user.idCheckStatus === "submitted";
  if (pending) {
    return (
      <div className="mx-auto max-w-xl px-5 pt-10 pb-12 sm:pt-16">
        <section className="v6-moment shadow-[3px_3px_0_var(--color-line-strong)]" aria-label="Application submitted">
          <WindowTitleBar label="SimbaCasa" />
          <CompletionBanner scene="onboarding" />
          <CompletionBody headline="That's your part done!" actions={<>
            <Link href="/" className="btn btn-primary">Back to homepage</Link>
            <Link href="/privacy#id-photos" className="v6-link inline-flex min-h-11 items-center text-sm">How we handle your ID photos</Link>
          </>}>
            <p>Your introduction and photos are with us. We'll take a look and let you know on Telegram once we've reviewed your application.</p>
            <p role="status" className="font-retro text-lg text-petrol"><span aria-hidden="true" className="mr-2 inline-block size-2 bg-gold" />Awaiting approval</p>
            <p>See you on the other side!</p>
          </CompletionBody>
        </section>
      </div>
    );
  }
  const showUpload = idPhotoUploadsAvailable();
  return (
    <div className="mx-auto max-w-2xl px-5 pt-6 pb-10 sm:pt-12">
      {!showUpload && <div className="mb-3"><BackLink href={rulesHref ?? "/explore"} /></div>}
      <h1 className="v6-h1">Identification</h1>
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
        {showUpload ? <IdCheckForm backHref={rulesHref ?? "/explore"} next={next} /> : (
          <RetroError title="Upload unavailable">{ID_UPLOAD_UNAVAILABLE}</RetroError>
        )}
      </div>

    </div>
  );
}
