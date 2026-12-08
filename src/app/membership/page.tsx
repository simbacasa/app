import { MembershipPicker } from "@/components/membership-picker";
import { HistoryBack } from "@/components/v6/history-back";
import { chargingNotice } from "@/lib/launch-copy";

export const metadata = { title: "Membership · SimbaCasa", robots: { index: false } };
export const dynamic = "force-dynamic";

const membershipDetails = [
  ["What’s free", "Browsing homes and contacting other members once your identity is verified are free. Taking down a post is also free."],
  ["What your membership includes", "You can publish homes and home searches for one year. Everyone gets the same membership and your contribution stays private."],
  ["When membership is needed", "After the launch period, you’ll need a membership to publish a new home or home search."],
  ["Renewing your membership", "You can choose to renew after a year and decide how much to contribute again. There’s no automatic renewal."],
];

export default function MembershipPage() {
  const starts = chargingNotice();

  return (
    <div className="mx-auto max-w-3xl px-5 pt-4 pb-10 sm:px-8 sm:pt-8">
      <HistoryBack fallback="/" />

      <header className="mt-8 max-w-2xl sm:mt-12">
        <p className="v6-edition">Membership</p>
        <h1 className="v6-display mt-3 text-balance text-petrol">A little from everyone, a better place for all.</h1>
        <p className="mt-4 max-w-prose text-pretty text-[1.0625rem] leading-relaxed text-ink-muted">
          Your contribution helps us look after our community, maintain the platform and keep SimbaCasa a fair and trustworthy place to find and share homes.
        </p>
      </header>

      <section aria-labelledby="membership-launch" className="mt-9 bg-gold-tint px-5 py-7 sm:mt-12 sm:px-8 sm:py-9">
        <h2 id="membership-launch" className="v6-h1 text-balance">Let’s get started together.</h2>
        <div className="mt-3 max-w-prose space-y-3 text-pretty leading-relaxed text-ink-soft">
          <p>For the first six weeks after launch, publishing homes and home searches is completely free.</p>
          <p>Anything you publish during this period remains free until you find a home, find someone for your home or take your post down.</p>
          {starts && <p className="text-sm">{starts}</p>}
        </div>
      </section>

      <section aria-labelledby="membership-annual" className="mt-10 max-w-prose sm:mt-14">
        <h2 id="membership-annual" className="v6-h2">One community. One membership.</h2>
        <p className="mt-3 text-pretty leading-relaxed text-ink-soft">
          Choose what feels right for you. Everyone enjoys the same membership, regardless of how much they contribute.
        </p>
        <p className="mt-3 text-[0.9375rem] text-ink-soft">Contributing during the free launch period is entirely optional.</p>
        <div className="mt-5"><MembershipPicker /></div>
        <p className="mt-2 text-sm text-ink-muted">Membership payments aren’t open yet.</p>
      </section>

      <section aria-labelledby="membership-details" className="mt-10 max-w-prose sm:mt-14">
        <h2 id="membership-details" className="v6-h2">Good to know.</h2>
        <div className="mt-3">
          {membershipDetails.map(([title, copy]) => (
            <details key={title}>
              <summary className="min-h-11 cursor-pointer py-3 text-[0.9375rem] font-medium text-petrol hover:underline underline-offset-4">
                {title}
              </summary>
              <p className="mb-3 pl-4 text-[0.9375rem] leading-relaxed text-ink-muted">{copy}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
