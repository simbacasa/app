import { ContactUs } from "@/components/contact-us";
import type { User } from "@/db/schema";
import { billingDate, contribution } from "@/lib/membership-contract";
import { hasDownloadableInvoice } from "@/lib/membership-invoice-records";
import type { memberRemoval } from "@/lib/member-removal";
import { membershipHistory } from "@/lib/membership-renewal";

/** All a removed member sees when they sign in: what happened, their refund, their receipts and how to reply. */
export async function MemberRemoved({ viewer, removal }: {
  viewer: Pick<User, "id" | "accountEmail">;
  removal: NonNullable<Awaited<ReturnType<typeof memberRemoval>>>;
}) {
  const paid = (await membershipHistory(viewer.id)).filter(payment => hasDownloadableInvoice(payment.externalRef));
  return <div className="onboarding-panel onboarding-centred text-center">
    {/* The room from the email about the same news. Phones see its middle, so the pixels stay whole. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src="/brand/email/scene-quiet-room.png" alt="" width={540} height={180}
      className="mx-auto mb-6 block h-[180px] w-full max-w-[540px] object-cover object-[38%_50%] [image-rendering:pixelated]" />
    <h1 className="v6-h1">Your membership has ended.</h1>
    <p className="mt-3 text-body text-ink-muted">SimbaCasa ended your membership on {billingDate(removal.at, "en")}. Your posts are no longer visible.</p>
    {removal.reason && <p className="mt-3 break-words text-body"><span className="font-medium">Reason:</span> {removal.reason}</p>}
    {removal.cents > 0 && <p className="mt-3 text-body">
      We refunded {contribution(removal.cents, "en")} for your unused days. It goes to your original payment method and may take a few days to appear.
    </p>}
    <p className="mt-3 text-body text-ink-muted">If you think this is a mistake, contact us and tell us what happened.</p>
    <ContactUs topic="account" context="membership" email={viewer.accountEmail} className="btn btn-primary mt-4" />
    {paid.length > 0 && <section className="mt-6" aria-labelledby="removed-receipts">
      <h2 id="removed-receipts" className="font-medium">Your receipts</h2>
      <ul>{paid.map(payment => <li key={payment.id}>
        <a className="v6-link inline-flex min-h-11 items-center text-sm" href={`/api/membership/invoices/${payment.id}`}>
          {billingDate(payment.createdAt, "en")}{payment.amountCents !== null && ` · ${contribution(payment.amountCents, "en")}`} · PDF
        </a>
      </li>)}</ul>
    </section>}
  </div>;
}
