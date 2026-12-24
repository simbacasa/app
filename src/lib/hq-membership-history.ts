import type { membershipBillingMail, membershipDeclarations, publishingMemberships } from "@/db/schema";

type Payment = Pick<typeof publishingMemberships.$inferSelect, "id" | "externalRef" | "startsAt">;
type Declaration = Pick<typeof membershipDeclarations.$inferSelect, "id" | "contractRef" | "submittedAt">;
type Confirmation = Pick<typeof membershipBillingMail.$inferSelect, "key" | "periodAt">;

export function groupMembershipHistory<P extends Payment, D extends Declaration, C extends Confirmation>(
  payments: readonly P[], declarations: readonly D[], confirmations: readonly C[],
) {
  const groups = new Map<string, {
    key: string; reference: string | null; startsAt: Date; payments: P[]; declarations: D[]; confirmations: C[];
  }>();
  const invoiceReferences = new Map<string, string | null>();
  function group(reference: string | null, fallback: string, date: Date) {
    const key = reference ? `contract:${reference}` : fallback;
    let entry = groups.get(key);
    if (!entry) {
      entry = { key, reference, startsAt: date, payments: [], declarations: [], confirmations: [] };
      groups.set(key, entry);
    } else if (date < entry.startsAt) {
      entry.startsAt = date;
    }
    return entry;
  }

  for (const payment of payments) {
    const renewal = /^renewal:(sub_[A-Za-z0-9_]+):(in_[A-Za-z0-9_]+)$/.exec(payment.externalRef ?? "");
    const reference = renewal?.[1] ?? payment.externalRef;
    if (renewal) {
      const [, subscription, invoice] = renewal;
      const existing = invoiceReferences.get(invoice);
      if (existing === undefined) invoiceReferences.set(invoice, subscription);
      else if (existing !== subscription) invoiceReferences.set(invoice, null);
    }
    group(reference, `payment:${payment.id}`, payment.startsAt).payments.push(payment);
  }
  for (const confirmation of confirmations) {
    const reference = /^contract:(.+)$/.exec(confirmation.key)?.[1];
    group(reference ? (invoiceReferences.get(reference) ?? reference) : null,
      `confirmation:${confirmation.key}`, confirmation.periodAt).confirmations.push(confirmation);
  }
  for (const declaration of declarations) {
    const reference = invoiceReferences.get(declaration.contractRef) ?? declaration.contractRef;
    group(reference, `declaration:${declaration.id}`, declaration.submittedAt).declarations.push(declaration);
  }
  return [...groups.values()].sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime());
}
