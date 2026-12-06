import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser, isMember } from "@/lib/session";
import { hasContact } from "@/lib/contact";
import { IdCheckForm } from "@/components/id-check-form";
import { RetroDialog, TapeLabel } from "@/components/v3/kit";
import { PixelLion } from "@/components/brand/pixel-lion";
import { VerifiedMark } from "@/components/brand/trust";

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

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
      <TapeLabel>Step 2 of 2</TapeLabel>
      <h1 className="v3-title mt-6 text-[clamp(2.25rem,1.6rem+2.6vw,3.25rem)]">Everyone verifies. Everyone belongs.</h1>
      <p className="mt-4 text-body text-ink-muted max-w-prose">
        Knowing who we&apos;re sharing with makes all the difference. Before you
        publish a home or a search, an admin checks your ID. Hosts and seekers,
        same rule. Browsing and saying hello don&apos;t need it.
      </p>

      {/* Two separate things, said separately. */}
      <ol className="mt-8 grid gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-2">
        <li className="bg-surface p-4">
          <p className="flex items-center justify-between gap-2 text-sm font-semibold">
            1 · Community approval <VerifiedMark label="Done" />
          </p>
          <p className="mt-1 text-sm text-ink-muted">An admin let you into SimbaCasa.</p>
        </li>
        <li className={`p-4 ${verified ? "bg-surface" : "bg-petrol-tint"}`}>
          <p className="flex items-center justify-between gap-2 text-sm font-semibold">
            2 · Verify your identity {verified && <VerifiedMark label="Done" />}
          </p>
          <p className="mt-1 text-sm text-ink-muted">A photo of your ID and a selfie, compared by an admin.</p>
        </li>
      </ol>

      <div className="mt-8">
        {verified ? (
          // Good news gets the happy pop-up. Nothing else on this page does.
          <RetroDialog title="SimbaCasa.exe · ID check" className="mx-auto max-w-md"
            action={<Link href={next} className="v3-retro-btn retro inline-flex min-h-11 items-center px-5 text-[1.25rem] leading-none text-ink">Make yourself at home</Link>}>
            <p className="display text-[1.75rem] font-[700] leading-tight">You&apos;re in.</p>
            <p className="mt-1">Welcome to the pride. Your identity has been verified: you can publish homes and searches now.</p>
          </RetroDialog>
        ) : user.idCheckStatus === "submitted" ? (
          <div className="card p-6 flex items-start gap-5">
            <PixelLion size={44} reveal className="shrink-0 text-gold" />
            <div className="text-sm text-ink-muted">
              <p className="font-semibold text-ink">Thanks, your photos are with the admins.</p>
              <p className="mt-1">We&apos;ll message you on Telegram once they&apos;ve looked at them.</p>
            </div>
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
        <h2 className="text-title font-semibold text-ink">What happens to the photos</h2>
        <p>
          They&apos;re stored privately, only an admin can open them, and only for a
          few minutes at a time. As soon as the check is done, both photos are
          deleted. We keep only that your ID was checked, when, and by which
          admin.
        </p>
        <p>
          A checked ID tells everyone that you are who you say you are. It
          doesn&apos;t vouch for anyone&apos;s behaviour, so keep meeting and agreeing
          things the way you normally would.
        </p>
      </section>
    </div>
  );
}
