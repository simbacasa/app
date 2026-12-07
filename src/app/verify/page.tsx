import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser, isMember } from "@/lib/session";
import { hasContact } from "@/lib/contact";
import { IdCheckForm } from "@/components/id-check-form";
import { Moment } from "@/components/v6/moment";
import { VerifiedMark } from "@/components/brand/trust";
import { idUploadsPaused, idCheckRequiredToPublish, ID_UPLOADS_PAUSED_MESSAGE } from "@/lib/pilot-flags";

export const dynamic = "force-dynamic";
export const metadata = { title: "Verify your identity · SimbaCasa" };

/** Only paths on this site, so the link can't send people elsewhere. */
const safeNext = (next: string | undefined) =>
  next && next.startsWith("/") && !next.startsWith("//") ? next : "/post";

export default async function VerifyPage({ searchParams }: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = safeNext((await searchParams).next);
  const user = await currentUser();
  if (!user) redirect(`/sign-in?next=/verify?next=${encodeURIComponent(next)}`);
  if (!isMember(user)) redirect("/join");
  if (!hasContact(user)) redirect(`/profile?next=/verify`);

  const verified = user.idCheckStatus === "verified";
  if (idUploadsPaused()) {
    return <PausedVerifyPage next={next} status={user.idCheckStatus} canPublish={verified || !idCheckRequiredToPublish()} />;
  }

  return (
    <div className="mx-auto max-w-2xl px-5 pt-6 pb-10 sm:pt-12">
      <p className="v6-edition">Step 2 of 2 · Verify your ID</p>
      <h1 className="v6-h1 mt-3">Verify your identity.</h1>
      <p className="mt-4 text-body text-ink-muted max-w-prose">
        ID verification is free. A SimbaCasa admin reviews your submission. You can keep
        browsing while you wait and contact hosts once your ID is verified.
      </p>

      {/* Two separate things, said separately. */}
      <ol className="mt-8 grid border-t border-[#E8E1D6] sm:grid-cols-2 sm:gap-6">
        <li className="border-b border-[#E8E1D6] py-4">
          <p className="flex items-center justify-between gap-2 text-sm font-semibold">
            1 · Community approval <VerifiedMark label="Done" />
          </p>
          <p className="mt-1 text-sm text-ink-muted">An admin let you into SimbaCasa.</p>
        </li>
        <li className={`border-b py-4 ${verified ? "border-[#E8E1D6]" : "border-petrol"}`} aria-current={verified ? undefined : "step"}>
          <p className="flex items-center justify-between gap-2 text-sm font-semibold">
            2 · Verify your identity {verified && <VerifiedMark label="Done" />}
          </p>
          <p className="mt-1 text-sm text-ink-muted">A photo of your ID and a selfie, compared by an admin.</p>
        </li>
      </ol>

      <div className="mt-8">
        {verified ? (
          // Good news gets the Simba Moment. Nothing else on this page does.
          <Moment title="You're in." className="max-w-md">
            <p>Your ID is verified. You can now contact hosts and publish homes or searches.</p>
            <Link href={next} className="btn btn-primary mt-4">Make yourself at home</Link>
          </Moment>
        ) : user.idCheckStatus === "submitted" ? (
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
              // Serious and plain: no retro here.
              <p role="alert" className="rounded-md border border-line-strong border-l-[3px] border-l-delete bg-surface p-4 mb-4 text-sm text-ink">
                The admins couldn&apos;t confirm your ID from the last photos. You
                can send new ones.
              </p>
            )}
            <IdCheckForm />
          </>
        )}
      </div>

      <section className="mt-12 border-t border-line pt-6 text-sm text-ink-muted max-w-prose space-y-3">
        <h2 className="v6-h2 !text-[1.375rem] text-ink">What happens to the photos</h2>
        <p>
          They&apos;re stored privately, only an admin can open them, and only for a
          few minutes at a time. They&apos;re kept until an admin has looked at them,
          then both photos are deleted. We keep only that your ID was checked,
          when, and by which admin. If you delete your account, they&apos;re deleted too.
        </p>
        <p>
          An admin&apos;s ID check isn&apos;t an official identity verification, and it
          doesn&apos;t vouch for anyone&apos;s behaviour, so keep meeting and agreeing
          things the way you normally would.
        </p>
      </section>
    </div>
  );
}

/**
 * ID uploads are paused for the pilot (P0-C, ID_UPLOADS_PAUSED). Says so
 * plainly, keeps community approval and ID verification apart, and tells the
 * member whether they can publish in the meantime.
 */
function PausedVerifyPage({ next, status, canPublish }: { next: string; status: string; canPublish: boolean }) {
  return (
    <div className="mx-auto max-w-2xl px-5 pt-6 pb-10 sm:pt-12">
      <p className="v6-edition">Identity · Paused during the pilot</p>
      <h1 className="v6-h1 mt-3">ID checks are paused.</h1>
      <p role="status" className="mt-4 max-w-prose border-l-2 border-gold pl-4 text-body">
        {ID_UPLOADS_PAUSED_MESSAGE}
      </p>
      <p className="mt-4 max-w-prose text-body text-ink-muted">
        Community approval and official ID verification are two different things.
        You&apos;re approved by the community. How SimbaCasa verifies identity is
        still being decided.
      </p>

      <ol className="mt-8 grid border-t border-[#E8E1D6] sm:grid-cols-2 sm:gap-6">
        <li className="border-b border-[#E8E1D6] py-4">
          <p className="flex items-center justify-between gap-2 text-sm font-semibold">
            1 · Community approval <VerifiedMark label="Done" />
          </p>
          <p className="mt-1 text-sm text-ink-muted">An admin let you into SimbaCasa.</p>
        </li>
        <li className="border-b border-[#E8E1D6] py-4">
          <p className="text-sm font-semibold">2 · ID check</p>
          <p className="mt-1 text-sm text-ink-muted">
            {status === "verified" ? "An admin checked your ID before the pause."
              : status === "submitted" ? "Your photos are with the admins. They'll finish the check, then delete them."
              : "Paused. Nothing to do for now."}
          </p>
        </li>
      </ol>

      <div className="mt-8">
        {canPublish ? (
          <>
            <p className="text-body">You can publish homes and searches during the pilot.</p>
            <Link href={next} className="btn btn-primary mt-4">Continue</Link>
          </>
        ) : (
          <p className="max-w-prose text-body text-ink-muted">
            For now, publishing is open to members whose ID an admin already checked.
            You can still browse. Contacting hosts requires a verified ID.
          </p>
        )}
      </div>
    </div>
  );
}
