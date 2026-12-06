import Link from "next/link";
import { MembershipPicker } from "@/components/membership-picker";
import { SunRays } from "@/components/brand/sun-rays";
import { TapeLabel } from "@/components/v3/kit";

export const metadata = { title: "Membership · SimbaCasa", robots: { index: false } };

/**
 * DESIGN PREVIEW. No payments exist in the app yet: there's no provider,
 * no membership table and no renewal logic. This page shows the intended
 * experience and says so; the button does nothing. When payments are built,
 * pass a real `onContinue` to MembershipPicker and remove the preview note.
 */
export default function MembershipPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:py-16">
      <p role="note" className="mb-10 rounded-md border border-dashed border-line-strong bg-surface px-4 py-3 text-sm text-ink-muted">
        <b className="font-semibold text-ink">Design preview.</b> Membership payments aren&apos;t live yet,
        so nothing here charges you. Publishing works as it does today.
      </p>

      <div className="grid gap-12 lg:grid-cols-[1fr_1.15fr]">
        <div>
          <TapeLabel>Membership</TapeLabel>
          <h1 className="v3-title mt-6 text-[clamp(2.25rem,1.5rem+3vw,3.75rem)]">A little from everyone, a better place for all.</h1>
          <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-muted max-w-md">
            One community. One membership. Choose what feels right for you.
          </p>

          <dl className="mt-10 space-y-6 text-[0.9375rem]">
            <div className="border-t border-line pt-4">
              <dt className="font-semibold">When it&apos;s needed</dt>
              <dd className="mt-1 text-ink-muted">When you publish: a home to share or a search. Browsing, saying hello and being found are free.</dd>
            </div>
            <div className="border-t border-line pt-4">
              <dt className="font-semibold">What it includes</dt>
              <dd className="mt-1 text-ink-muted">A year of publishing homes and searches, for everyone the same. No tiers, no badges for paying more, and the amount never shows on your profile.</dd>
            </div>
            <div className="border-t border-line pt-4">
              <dt className="font-semibold">How renewal works</dt>
              <dd className="mt-1 text-ink-muted">Once a year. We&apos;ll remind you on Telegram before it runs out, and you choose the amount again each time.</dd>
            </div>
            <div className="border-t border-line pt-4">
              <dt className="font-semibold">Hosting for the first time?</dt>
              <dd className="mt-1 text-ink-muted">The first 100 hosts are planned to get three months free. <Link href="/first-pride" className="link text-ink">The First Pride</Link></dd>
            </div>
          </dl>
        </div>

        <div className="relative">
          <div className="v3-board-card relative overflow-hidden rounded-md p-6 sm:p-8">
            <SunRays className="pointer-events-none absolute -right-[22%] -top-[40%] w-[55%] text-gold/25" />
            <p className="relative display text-[1.75rem] font-[650] leading-tight">Your yearly contribution</p>
            <p className="relative mt-1 text-sm text-ink-muted">From €10. Suggested €25.</p>
            <div className="relative mt-6"><MembershipPicker /></div>
          </div>
        </div>
      </div>
    </div>
  );
}
