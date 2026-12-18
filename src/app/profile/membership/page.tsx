import { ContactUs } from "@/components/contact-us";
import { LegalLanguageSelector } from "@/components/legal-language-selector";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { readContractConfirmation } from "@/lib/membership-contract-email";
import { syncBillingEmail } from "@/lib/membership-renewal";
import { loadPersonalMembership } from "@/lib/personal-membership";
import { membershipLocale } from "@/lib/membership-copy";
import { BackLink } from "@/components/v6/back-link";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { MembershipCelebration } from "@/components/v6/membership-celebration";
import { ReturnToPublishingDraft } from "@/components/return-to-publishing-draft";
import { PersonalMembership } from "@/components/personal-membership";

export const dynamic = "force-dynamic";
export const metadata = { title: "Membership · SimbaCasa", robots: { index: false } };

export default async function ProfileMembership({ searchParams }: { searchParams: Promise<{ checkout?: string; billing?: string; lang?: string; recover?: string }> }) {
  const [user, { checkout, billing: portal, lang, recover }] = await Promise.all([currentUser(), searchParams]);
  const invoice = typeof recover === "string" && /^in_[A-Za-z0-9_]+$/.test(recover) ? recover : null;
  if (!user || user.isBanned) {
    const resume = new URLSearchParams({ ...(checkout ? { checkout } : {}), ...(portal ? { billing: portal } : {}), ...(invoice ? { recover: invoice } : {}), lang: membershipLocale(lang) });
    redirect(`/sign-in?${new URLSearchParams({ next: `/profile/membership?${resume}` })}`);
  }
  let membership = await loadPersonalMembership(user.id);
  if (portal === "returned" && membership.billing?.customerId) {
    await syncBillingEmail(membership.billing.customerId).catch(() => undefined);
    membership = await loadPersonalMembership(user.id);
  }
  const { available, billing, payments } = membership;
  const locale = membershipLocale(lang);
  if (invoice && billing?.failedInvoiceId === invoice && ["past_due", "unpaid"].includes(billing.status)) {
    redirect(`/api/membership/recover?${new URLSearchParams({ invoice, lang: locale })}`);
  }
  const now = new Date();
  const paidTerm = checkout === "returned" && billing?.status === "active" && billing.subscriptionId
    ? payments.find(payment => payment.source === "payment" && payment.amountCents && payment.amountCents > 0
      && payment.externalRef?.startsWith(`renewal:${billing.subscriptionId}:`)
      && payment.startsAt <= now && payment.endsAt > now)
    : null;
  if (paidTerm) {
    const confirmationLocale = billing?.locale ?? locale;
    const contract = await readContractConfirmation(user.id, billing?.subscriptionId ?? undefined);
    return <div data-focused-screen className="mx-auto max-w-xl px-5 py-6 sm:py-10">
      <MembershipCelebration locale={confirmationLocale} periodEnd={paidTerm.endsAt} cents={paidTerm.amountCents}
        renewalAt={!billing?.cancelAt && billing?.renewalAt && billing.renewalAt > now ? billing.renewalAt : null} />
      {contract && <a className="v6-link mt-3 inline-flex min-h-11 items-center" href="/api/membership/contract">
        {confirmationLocale === "de" ? "Vertragsbestätigung speichern" : "Download contract confirmation"}
      </a>}
      <ReturnToPublishingDraft german={confirmationLocale === "de"} ownerId={user.id} paid canResume checkoutReturned />
    </div>;
  }
  return (
    <div className="mx-auto my-6 w-[calc(100%-1.5rem)] max-w-lg border border-petrol-deep bg-background shadow-[3px_3px_0_color-mix(in_srgb,var(--color-petrol-deep)_26%,transparent)]">
      <WindowTitleBar label={<h1>{locale === "de" ? "Deine Mitgliedschaft" : "Your membership"}</h1>}
        action={<LegalLanguageSelector locale={locale} titleBar />} />
      <div className="space-y-3 p-4 sm:p-5">
        <BackLink href="/profile">{locale === "de" ? "Zurück zum Profil" : "Back to profile"}</BackLink>
        <ContactUs topic="account" context="membership" email={user.accountEmail} />
        <PersonalMembership user={user} billing={billing} payments={payments} available={available} locale={locale} checkout={checkout} standalone />
      </div>
    </div>
  );
}
