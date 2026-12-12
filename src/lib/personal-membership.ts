import { billingDate, contribution, type MembershipLocale } from "./membership-contract";
import { billingFor, membershipHistory } from "./membership-renewal";

type Billing = Awaited<ReturnType<typeof billingFor>>;
type Payments = Awaited<ReturnType<typeof membershipHistory>>;

export function contributionName(cents: number) {
  return cents === 500 ? "Happy Roar" : cents === 1000 ? "Mighty Roar" : "Roar Your Way";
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
