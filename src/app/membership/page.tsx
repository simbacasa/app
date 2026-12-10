import { MembershipCheckout } from "@/components/membership-checkout";
import { MembershipPicker } from "@/components/membership-picker";
import { HistoryBack } from "@/components/v6/history-back";
import { formatDay, todayInBerlin } from "@/lib/dates";
import { chargingNotice } from "@/lib/launch-copy";
import { currentUser } from "@/lib/session";
import { isStripeConfigured, membershipEnd, recordReturn } from "@/lib/stripe-membership";

export const metadata = { title: "Membership · SimbaCasa", robots: { index: false } };
export const dynamic = "force-dynamic";

const membershipDetails = [
  ["What’s free", "Joining, browsing and messaging other members after verification are free. You can always mark a home as taken, mark a search as found or take a post down."],
  ["What your contribution covers", "Your contribution gives you one year of publishing access. Everyone gets the same access and your contribution stays private."],
  ["When you need publishing access", "Once charging starts, you’ll need active publishing access to publish, edit or relist a home offer or search."],
  ["What happens when your year ends", "Your profile stays active and you can still message other members. Posts already live stay up through their posted dates, unless you mark them as taken or found or take them down. You can choose to renew whenever you’re ready. There’s no automatic renewal."],
];

export default async function MembershipPage({ searchParams }: { searchParams: Promise<{ paid?: string }> }) {
  const starts = chargingNotice();
  const [viewer, { paid }] = await Promise.all([currentUser(), searchParams]);
  const payments = isStripeConfigured();
  // Back from Stripe: record it now rather than wait for the webhook.
  const justPaid = viewer && paid && payments ? await recordReturn(viewer.id, paid).catch(() => null) : null;
  const endsAt = viewer ? justPaid ?? await membershipEnd(viewer.id) : null;
  const until = endsAt && formatDay(todayInBerlin(endsAt));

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
          <p>Publishing home offers and searches is free until charging starts.</p>
          <p>Posts you publish in that time can stay live through their posted dates. Editing or relisting after charging starts requires active publishing access.</p>
          {starts && <p className="text-sm">{starts}</p>}
        </div>
      </section>

      <section aria-labelledby="membership-annual" className="mt-10 max-w-prose sm:mt-14">
        <h2 id="membership-annual" className="v6-h2">One community. One membership.</h2>
        <p className="mt-3 text-pretty leading-relaxed text-ink-soft">
          Choose what feels right for you. Everyone enjoys the same membership, regardless of how much they contribute.
        </p>
        <p className="mt-3 text-[0.9375rem] text-ink-soft">Contributing before charging starts is entirely optional.</p>
        {until && (
          <p role="status" className="mt-5 border-l-4 border-gold bg-gold-tint px-4 py-3 text-pretty text-ink">
            {justPaid ? <>Thank you! Your membership runs until <strong>{until}</strong>. Stripe emails you the receipt.</>
              : <>Your membership runs until <strong>{until}</strong>. Contributing again adds a year after that.</>}
          </p>
        )}
        {payments ? (
          <div className="mt-5"><MembershipCheckout signedIn={Boolean(viewer)} /></div>
        ) : (
          <>
            <div className="mt-5"><MembershipPicker /></div>
            <p className="mt-2 text-sm text-ink-muted">Membership payments aren’t open yet.</p>
          </>
        )}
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
