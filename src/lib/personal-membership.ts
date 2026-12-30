import { billingDate, contribution, type MembershipLocale } from "./membership-contract";
import { billingFor, membershipHistory } from "./membership-renewal";

type Billing = Awaited<ReturnType<typeof billingFor>>;
type Payments = Awaited<ReturnType<typeof membershipHistory>>;

export function contributionName(_cents: number) {
  return "SimbaCasa Membership";
}

export function personalMembership(billing: Billing, payments: Payments, now: Date) {
  const current = payments.find(p => p.startsAt <= now && p.endsAt > now);
  const paidHistory = payments.filter(p => p.amountCents !== null);
  const failed = billing?.status === "past_due" || billing?.status === "unpaid";
  const billingActive = Boolean(billing?.subscriptionId && (
    failed || (billing.status === "active" && (!billing.cancelAt || billing.cancelAt > now))
  ));
  const paidCents = current?.amountCents ?? (billingActive
    ? paidHistory.find(p => p.startsAt <= now)?.amountCents ?? billing?.contributionCents ?? null
    : null);
  const ends = billingActive && billing?.cancelAt ? billing.cancelAt : !billingActive ? current?.endsAt : undefined;
  return { current, paidHistory, failed, billingActive, paidCents, ends };
}

/** Back from checkout, and the first payment of this membership hasn't been recorded yet. */
export function awaitingFirstPayment(billing: Billing, payments: Payments, now: Date) {
  if (!billing?.checkoutId || payments.some(p => p.startsAt <= now && p.endsAt > now)) return false;
  if (!billing.subscriptionId) return billing.status === "pending";
  // Stripe can report the membership as active a moment before the payment itself arrives.
  return ["active", "incomplete"].includes(billing.status)
    && !payments.some(p => p.externalRef?.startsWith(`renewal:${billing.subscriptionId}:`));
}

export function personalMembershipLabel(state: ReturnType<typeof personalMembership>, billing: Billing,
  admitted: boolean, locale: MembershipLocale) {
  const de = locale === "de";
  if (state.failed && state.billingActive) return de ? "Zahlung offen" : "Payment due";
  if (state.ends) {
    const until = billingDate(state.ends, locale);
    if (!state.billingActive && state.current?.source === "admin") {
      return de ? `Veröffentlichen bis ${until}` : `Publishing access until ${until}`;
    }
    return de ? `Aktiv bis ${until}` : `Active until ${until}`;
  }
  if (state.billingActive && state.paidCents !== null) {
    const amount = contribution(state.paidCents, locale);
    if (billing?.billingInterval === "year") return de ? `${amount}/Jahr` : `${amount}/year`;
    return `${contributionName(state.paidCents)} · ${amount}/${de ? "Monat" : "month"}`;
  }
  return admitted ? (de ? "Community-Mitglied" : "Community member") : (de ? "Einrichtung läuft" : "Setup in progress");
}


export async function loadPersonalMembership(userId: string) {
  try {
    const [billing, payments] = await Promise.all([billingFor(userId), membershipHistory(userId)]);
    return { available: true as const, billing, payments };
  } catch {
    return { available: false as const, billing: null, payments: [] };
  }
}

/** Whether deleting the account now would give up paid days. If we can't tell, the person still gets the warning. */
export function losesPaidDays({ available, billing }: {
  available: boolean; billing?: { status: string; renewalAt: Date | null } | null;
}, now = new Date()) {
  if (!available) return true;
  return !!billing?.renewalAt && billing.renewalAt > now
    && !["pending", "canceled", "incomplete", "incomplete_expired", "withdrawn"].includes(billing.status);
}
