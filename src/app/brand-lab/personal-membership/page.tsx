import Link from "next/link";
import { notFound } from "next/navigation";
import { PersonalMembership } from "@/components/personal-membership";
import type { User, membershipBilling, publishingMemberships } from "@/db/schema";
import { MembershipReviewWindow } from "./window";

const states = ["launch", "free", "active", "cancel", "cancelled", "expired", "failed", "scheduled", "pending", "unavailable"] as const;

export default async function PersonalMembershipReview({ searchParams }: {
  searchParams: Promise<{ state?: string; lang?: string }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { state, lang } = await searchParams;
  const de = lang === "de";
  const useBilling = Boolean(state && !["launch", "free", "unavailable"].includes(state));
  const now = new Date();
  const offset = (days: number) => new Date(now.getTime() + days * 86_400_000);
  const billing: typeof membershipBilling.$inferSelect | null = useBilling ? {
    userId: "membership-review",
    customerId: null,
    subscriptionId: state === "pending" ? null : "sub_preview",
    checkoutId: state === "pending" ? "cs_test_membership_review" : null,
    status: state === "expired" ? "canceled" : state === "failed" ? "past_due" : state === "pending" ? "pending" : "active",
    email: "membership-review@example.invalid",
    locale: de ? "de" : "en",
    consentVersion: "review", consentAt: offset(-12),
    contributionCents: state === "scheduled" ? 1500 : 1000,
    billingInterval: "month", startsAt: offset(-12), renewalAt: offset(18),
    cancelAt: state === "cancelled" ? offset(18) : state === "expired" ? offset(-1) : null,
    graceUntil: state === "failed" ? offset(5) : null,
    failedInvoiceId: state === "failed" ? "in_preview" : null,
    failedPeriodAt: state === "failed" ? offset(-9) : null,
    firstTermEndsAt: null,
  } : null;
  const payments: (typeof publishingMemberships.$inferSelect)[] = useBilling && state !== "pending" ? [{
    id: 1, userId: "membership-review", startsAt: offset(-12), endsAt: state === "expired" ? offset(-1) : offset(18),
    source: "payment", amountCents: 1000, currency: "eur", externalRef: "renewal:sub_preview:in_preview", createdAt: offset(-12),
  }] : [];
  return <div className="mx-auto max-w-3xl space-y-3 px-4 py-6">
    <h1 className="v6-h1">Membership design review</h1>
    <p>Synthetic records for visual review. No payment is collected.</p>
    <nav aria-label="Preview states" className="flex flex-wrap gap-3">
      {states.map(item => <Link className="v6-link" key={item} href={`?state=${item}${de ? "&lang=de" : ""}`}>{item}</Link>)}
    </nav>
    <MembershipReviewWindow key={state} de={de}>
      <PersonalMembership user={{
        id: "membership-review", name: "Review member", memberStatus: "member", idCheckStatus: "verified",
        onboardingCompletedAt: now, accountEmailVerifiedAt: now, communityActivatedAt: now, isBanned: false,
      } as User}
        billing={billing} payments={payments} locale={de ? "de" : "en"} available={state !== "unavailable"}
        launchPreview={!state || state === "launch"} />
    </MembershipReviewWindow>
  </div>;
}
