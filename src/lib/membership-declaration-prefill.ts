import { stripe } from "@/lib/stripe-membership";
import { currentUser } from "@/lib/session";
import { billingFor, membershipHistory } from "@/lib/membership-renewal";
import { cancelsAtPeriodEnd, billingDate, contribution, plannedTermination, type MembershipLocale } from "@/lib/membership-contract";

export async function membershipDeclarationPrefill(locale: MembershipLocale) {
  const member = await currentUser().catch(() => null);
  if (!member) return undefined;
  const billing = await billingFor(member.id).catch(() => null);
  const payments = await membershipHistory(member.id).catch(() => []);
  const details = declarationDetails(member, billing, payments, locale);
  if (!billing?.subscriptionId && details.contractRef && /^cs_(test|live)_/.test(details.contractRef)) {
    const session = await stripe().checkout.sessions.retrieve(details.contractRef).catch(() => null);
    if (session && session.mode === "payment" && session.payment_status === "paid"
      && session.client_reference_id === member.id) {
      details.email = session.customer_details?.email ?? session.customer_email ?? details.email;
    }
  }
  return { accountId: member.id, details };
}

export function declarationDetails(
  member: Pick<NonNullable<Awaited<ReturnType<typeof currentUser>>>, "name" | "email" | "emailVerified" | "accountEmail" | "accountEmailVerifiedAt">,
  billing: Awaited<ReturnType<typeof billingFor>>,
  payments: Awaited<ReturnType<typeof membershipHistory>>,
  locale: MembershipLocale,
) {
  const legacy = !billing?.subscriptionId
    ? payments.find(payment =>
      payment.source === "payment" && /^cs_(test|live)_/.test(payment.externalRef ?? "")) : undefined;
  const paidPeriods = billing?.subscriptionId ? payments.filter(payment =>
    payment.source === "payment" && payment.externalRef?.startsWith(`renewal:${billing.subscriptionId}:`)) : [];
  const firstPayment = paidPeriods.at(-1) ?? legacy;
  const currentPayment = paidPeriods.find(payment => payment.startsAt <= new Date() && payment.endsAt > new Date());
  const annual = billing?.billingInterval === "year";
  const de = locale === "de";
  const initialEnd = billing?.startsAt ? new Date(billing.startsAt) : null;
  if (initialEnd) initialEnd.setUTCFullYear(initialEnd.getUTCFullYear() + 1);
  const end = billing?.cancelAt ?? (annual && !cancelsAtPeriodEnd(billing?.consentVersion) && initialEnd
    ? plannedTermination(new Date(), billing?.firstTermEndsAt ?? initialEnd) : billing?.renewalAt ?? legacy?.endsAt);
  const contractLabel = billing?.subscriptionId ? annual
    ? de ? "Jahresmitgliedschaft" : "Annual membership"
    : de ? "Monatsmitgliedschaft" : "Monthly membership"
    : legacy ? de ? "Befristete Mitgliedschaft" : "Fixed-term membership" : undefined;
  return {
    name: member.name || undefined,
    email: billing?.email || (member.accountEmailVerifiedAt ? member.accountEmail : undefined) || (member.emailVerified && !member.email.endsWith(".invalid") ? member.email : undefined),
    contractRef: billing?.subscriptionId ?? legacy?.externalRef ?? undefined,
    contractLabel,
    price: billing?.subscriptionId ? contribution(currentPayment?.amountCents ?? billing.contributionCents, locale)
      : legacy?.amountCents != null ? contribution(legacy.amountCents, locale) : undefined,
    paymentOutstanding: billing?.status === "past_due" || billing?.status === "unpaid",
    recordedPayment: firstPayment?.amountCents != null ? contribution(firstPayment.amountCents, locale) : undefined,
    expectedEnd: end ? billingDate(end, locale) : undefined,
    expectedEndAt: end?.toISOString(),
  };
}
