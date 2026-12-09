import { BackLink } from "@/components/v6/back-link";
import { RetroError } from "@/components/v6/retro-error";
import { ID_UPLOAD_UNAVAILABLE, idPhotoUploadsAvailable } from "@/lib/id-photo-storage";
import { idPhotoCutoff } from "@/lib/id-check-policy";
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
          </div>
        </section>
      </div>
    );
  }
  const pending = user.idCheckStatus === "submitted";
  const expired = pending && (user.idSubmittedAt ?? user.updatedAt) <= idPhotoCutoff();
  if (pending && !expired) {
    return (
      <div className="mx-auto max-w-xl px-5 pt-10 pb-12 sm:pt-16">
        <section className="v6-moment shadow-[3px_3px_0_var(--color-line-strong)]" aria-labelledby="application-received">
          <WindowTitleBar label="Over to us" />
          <div className="border-2 border-t-white border-l-white border-r-line-strong border-b-line-strong px-5 py-6 sm:p-8">
            <h1 id="application-received" className="v6-h1">Application received!</h1>
            <p className="mt-3 text-body text-ink-muted">
              Your photos are in. Our team will check your ID and selfie, then send you an update on Telegram.
            </p>
            <p className="mt-3 text-body text-ink-muted">In the meantime, have a look around.</p>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1">
              <Link href="/explore" className="btn btn-primary">Explore SimbaCasa</Link>
              <Link href="/privacy#id-photos" className="v6-link inline-flex min-h-11 items-center text-sm">
                How we handle your ID photos
              </Link>
            </div>
          </div>
        </section>
      </div>
    );
  }
  const rulesHref = !user.onboardingCompletedAt && user.houseRulesAcceptedAt ? `${join}&step=rules` : null;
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
        {expired && (
          <RetroError title="Submission expired" className="mb-4">
            Your submission expired. Upload a new ID photo and selfie to try again.
          </RetroError>
        )}
        {showUpload ? <IdCheckForm backHref={rulesHref ?? "/explore"} next={next} /> : (
          <RetroError title="Upload unavailable">{ID_UPLOAD_UNAVAILABLE}</RetroError>
        )}
      </div>

    </div>
  );
}
