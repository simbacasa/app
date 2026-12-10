import { eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { membershipBilling, membershipDeclarations } from "@/db/schema";
import { billingDate } from "./membership-contract";
import { manageRecurringMembership } from "./membership-renewal";
import { sendBillingEmail } from "./membership-mail";

type Declaration = typeof membershipDeclarations.$inferSelect;

export function declarationReceipt(row: Declaration): string {
  const de = row.locale === "de";
  const kind = row.kind === "withdraw" ? (de ? "Widerruf" : "Withdrawal")
    : row.kind === "extraordinary" ? (de ? "Außerordentliche Kündigung" : "Extraordinary cancellation")
    : (de ? "Ordentliche Kündigung" : "Ordinary cancellation");
  return [
    kind,
    `${de ? "Vorgang" : "Reference"}: ${row.id}`,
    `${de ? "Name" : "Name"}: ${row.name}`,
    `${de ? "Vertrag" : "Contract"}: ${row.contractRef}`,
    `${de ? "E-Mail" : "Email"}: ${row.email}`,
    `${de ? "Eingang" : "Received"}: ${row.submittedAt.toISOString()}`,
    row.desiredDate && `${de ? "Gewünschtes Ende" : "Requested end"}: ${row.desiredDate}`,
    row.reason && `${de ? "Begründung" : "Reason"}: ${row.reason}`,
    row.effectiveAt
      ? `${de ? "Vertragsende" : "Contract ends"}: ${billingDate(row.effectiveAt, row.locale)}`
      : (de ? "Wir prüfen die Zuordnung und das Vertragsende." : "We’ll check the contract details and effective date."),
  ].filter(Boolean).join("\n");
}

export async function processDeclaration(row: Declaration) {
  const db = getDb();
  if (row.kind === "cancel" && !row.effectiveAt && !row.desiredDate && /^sub_[A-Za-z0-9]+$/.test(row.contractRef)) {
    const [member] = await db.select().from(membershipBilling)
      .where(eq(membershipBilling.subscriptionId, row.contractRef));
    if (member && member.email === row.email) {
      try {
        await manageRecurringMembership(member.userId, { kind: "cancel" });
        const [updated] = await db.select().from(membershipBilling).where(eq(membershipBilling.userId, member.userId));
        if (updated?.cancelAt) {
          row = { ...row, effectiveAt: updated.cancelAt };
          await db.update(membershipDeclarations).set({ effectiveAt: updated.cancelAt }).where(eq(membershipDeclarations.id, row.id));
        }
      } catch {
        // Keep the original declaration for review even if Stripe is unavailable.
      }
    }
  }
  if (!row.confirmedAt && await sendBillingEmail(`declaration:${row.id}`, row.email,
    row.locale === "de" ? "Eingangsbestätigung von SimbaCasa" : "SimbaCasa confirmation of receipt", declarationReceipt(row))) {
    await db.update(membershipDeclarations).set({ confirmedAt: new Date() }).where(eq(membershipDeclarations.id, row.id));
  }
  return row;
}

export async function retryDeclarationConfirmations() {
  const pending = await getDb().select().from(membershipDeclarations).where(isNull(membershipDeclarations.confirmedAt))
    .orderBy(membershipDeclarations.submittedAt).limit(10);
  for (const row of pending) await processDeclaration(row);
  return pending.length;
}
