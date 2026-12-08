import { BackLink } from "@/components/v6/back-link";
import { RetroError } from "@/components/v6/retro-error";
import { ID_UPLOAD_UNAVAILABLE, idPhotoUploadsAvailable } from "@/lib/id-photo-storage";
import { idPhotoCutoff, ID_PHOTO_RETENTION_DAYS } from "@/lib/id-check-policy";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser, isMember } from "@/lib/session";
import { hasAcceptedOnboarding } from "@/lib/onboarding-progress";
import { OnboardingSteps } from "@/components/onboarding-steps";
import { IdCheckForm } from "@/components/id-check-form";
import { Moment } from "@/components/v6/moment";
import { VerifiedMark } from "@/components/brand/trust";

export const dynamic = "force-dynamic";
export const metadata = { title: "Verify your identity · SimbaCasa" };

/** Only paths on this site, so the link can't send people elsewhere. */
const safeNext = (next: string | undefined) =>
  typeof next === "string" && /^\/(?![\/\\])/.test(next) && !/[\\\r\n\t]/.test(next) ? next : "/";

export default async function VerifyPage({ searchParams }: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = safeNext((await searchParams).next);
  const user = await currentUser();
  if (!user) redirect(`/sign-in?${new URLSearchParams({ next: `/verify?${new URLSearchParams({ next })}` })}`);
  const join = `/join?${new URLSearchParams({ next })}`;
  if (user.isBanned || !isMember(user) || !hasAcceptedOnboarding(user)) redirect(join);
  const verified = user.idCheckStatus === "verified";
  if (verified && !user.onboardingCompletedAt) redirect(join);
  const pending = user.idCheckStatus === "submitted";
  const expired = pending && (user.idSubmittedAt ?? user.updatedAt) <= idPhotoCutoff();
  return (
    <div className="mx-auto max-w-2xl px-5 pt-6 pb-10 sm:pt-12">
      <div className="mb-3"><BackLink href="/search">Back to browsing</BackLink></div>
      <OnboardingSteps current="Identity verification" />
      <h1 className="v6-h1">Let’s build trust.</h1>
      <p className="mt-3 text-body text-ink-muted max-w-prose">
        Knowing who we’re sharing our homes with is an important part of SimbaCasa. That’s why we ask every member to verify their identity.
      </p>

      <div className="mt-8">
        {verified ? (
          // Good news gets the Simba Moment. Nothing else on this page does.
          <Moment title="You're in." className="max-w-md">
            <p>Your ID is verified. You can now contact hosts and publish homes or searches.</p>
            <Link href={next} className="btn btn-primary mt-4">Make yourself at home</Link>
          </Moment>
        ) : pending && !expired ? (
          <div role="status" className="border-l-2 border-petrol pl-4">
            <div className="text-sm text-ink-muted">
              <p className="font-semibold text-ink">Verification pending</p>
              <p className="mt-1">You can keep browsing. The SimbaCasa bot will message you on Telegram when your review is complete.</p>
            </div>
            <Link href={next} className="btn btn-secondary mt-4">Back to browsing</Link>
          </div>
        ) : (
          <>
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
            {idPhotoUploadsAvailable() ? <IdCheckForm /> : (
              <RetroError title="Upload unavailable">{ID_UPLOAD_UNAVAILABLE}</RetroError>
            )}
          </>
        )}
      </div>

      <section className="mt-12 border-t border-line pt-6 text-sm text-ink-muted max-w-prose space-y-3">
        <h2 className="v6-h2 !text-[1.375rem] text-ink">What happens to the photos</h2>
        <p>
          They&apos;re stored privately. Only admins can open them through the review page.
          Both photos are deleted after review. If your submission is still waiting after {ID_PHOTO_RETENTION_DAYS} days, it expires
          and the photos are removed by the daily cleanup. If you delete your account,
          they&apos;re deleted too.
        </p>
        <p>
          An admin&apos;s ID check isn&apos;t official identity verification and
          doesn&apos;t vouch for anyone&apos;s behaviour, so keep meeting and agreeing
          things the way you normally would.
        </p>
      </section>
    </div>
  );
}
