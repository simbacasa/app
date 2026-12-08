import Link from "next/link";
import { MembershipPicker } from "@/components/membership-picker";
import { LAUNCH_OFFER, LAUNCH_OFFER_SMALL_PRINT, chargingNotice } from "@/lib/launch-copy";

export const metadata = { title: "Membership · SimbaCasa", robots: { index: false } };
// The free-period copy names the charging date while it is ahead, so it must not be frozen at build time.
export const dynamic = "force-dynamic";

/**
 * DESIGN PREVIEW. The app has no payment provider or self-service renewal.
 * This page shows the intended
 * experience and says so; the button does nothing. When payments are built,
 * pass a real `onContinue` to MembershipPicker and remove the preview note.
 */
export default function MembershipPage() {
  return (
    <div className="mx-auto max-w-5xl px-5 pt-6 pb-10 sm:pt-12">
      <p role="note" className="mb-8 bg-petrol-tint px-4 py-3 text-sm text-ink">
        <b className="font-semibold text-ink">Design preview.</b> Membership payments aren&apos;t live yet,
        so nothing here charges you. Publishing works as it does today.
      </p>

      <div className="grid gap-12 lg:grid-cols-[1fr_1.15fr]">
        <div>
          <p className="v6-edition">Membership</p>
          <h1 className="v6-h1 mt-3">A little from everyone, a better place for all.</h1>
          <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-muted max-w-md">
            One community. One membership. Choose what feels right for you.
          </p>

          <dl className="mt-10 space-y-6 text-[0.9375rem]">
            <div className="border-t border-[#E8E1D6] pt-4">
              <dt className="font-semibold">When it&apos;s needed</dt>
              <dd className="mt-1 text-ink-muted">When you publish: a home to share or a home search. Searching for a place, saying hello and being found are free.</dd>
            </div>
            <div className="border-t border-[#E8E1D6] pt-4">
              <dt className="font-semibold">What it includes</dt>
              <dd className="mt-1 text-ink-muted">A year of publishing homes and searches, for everyone the same. No tiers, no badges for paying more and the amount never shows on your profile.</dd>
            </div>
            <div className="border-t border-[#E8E1D6] pt-4">
              <dt className="font-semibold">How renewal works</dt>
              <dd className="mt-1 text-ink-muted">Planned: once a year. We&apos;ll remind you on Telegram before it runs out and you choose the amount again each time. Posts you published during your year stay up through their dates either way.</dd>
            </div>
            <div className="border-t border-[#E8E1D6] pt-4">
              <dt className="font-semibold">Free while we get started</dt>
              <dd className="mt-1 text-ink-muted">{chargingNotice() ?? LAUNCH_OFFER} {LAUNCH_OFFER_SMALL_PRINT} <Link href="/first-pride" className="link text-ink">The First Pride pilot</Link></dd>
            </div>
          </dl>
        </div>

        <div className="relative">
          <div className="relative border-t border-petrol pt-6 lg:border lg:border-line lg:p-8">
            <p className="relative v6-h2">Your yearly contribution</p>
            <p className="relative mt-1 text-sm text-ink-muted">From €10. Suggested €25.</p>
            <div className="relative mt-6"><MembershipPicker /></div>
          </div>
        </div>
      </div>
    </div>
  );
}
