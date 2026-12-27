import { and, desc, eq, inArray, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import { billingEmailDispatches, membershipBilling, membershipBillingMail, membershipDeclarations } from "@/db/schema";
import { billingDate } from "./membership-contract";
import { manageRecurringMembership } from "./membership-renewal";
import { siteUrl } from "./bot";
import { billingDispatchReady, billingRecipientCondition, sendBillingEmail } from "./billing-email";

type Declaration = typeof membershipDeclarations.$inferSelect;

function receivedAt(date: Date, locale: Declaration["locale"]) {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", {
    day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit",
    timeZone: "Europe/Berlin", timeZoneName: "short",
  }).format(date);
}

export function declarationReceipt(row: Declaration): string {
  const de = row.locale === "de";
  const kind = row.kind === "withdraw" ? (de ? "Widerruf" : "Withdrawal")
    : row.kind === "extraordinary" ? (de ? "Außerordentliche Kündigung" : "Extraordinary cancellation")
    : (de ? "Ordentliche Kündigung" : "Ordinary cancellation");
  return [
    kind,
    de ? "Über die Online-Bestätigungsfunktion abgegeben." : "Submitted through the online confirmation button.",
    `${de ? "Vorgang" : "Reference"}: ${row.id}`,
    `${de ? "Name" : "Name"}: ${row.name}`,
    row.contractRef && `${de ? "Vertrag" : "Contract"}: ${/^sub_/.test(row.contractRef) ? (de ? "SimbaCasa-Mitgliedschaft" : "SimbaCasa Membership") : row.contractRef}`,
    row.email && `${de ? "E-Mail" : "Email"}: ${row.email}`,
    `${de ? "Eingang" : "Received"}: ${receivedAt(row.submittedAt, row.locale)}`,
    row.desiredDate && `${de ? "Gewünschtes Ende" : "Requested end"}: ${row.desiredDate}`,
    row.reason && `${de ? "Begründung" : "Reason"}: ${row.reason}`,
    row.effectiveAt
      ? `${de ? "Vertragsende" : "Contract ends"}: ${billingDate(row.effectiveAt, row.locale)}`
      : row.expectedEndAt
        ? `${de ? "Voraussichtliches Vertragsende" : "Expected end date"}: ${billingDate(row.expectedEndAt, row.locale)}`
        : row.kind === "withdraw"
          ? (de ? "Wir haben deinen Widerruf erhalten. Eine gegebenenfalls fällige Erstattung bearbeiten wir nach den gesetzlichen Vorgaben." : "We received your withdrawal. We’ll process any refund due under statutory rules.")
          : (de ? "Wir prüfen die Zuordnung und das Vertragsende." : "We’ll check the contract details and effective date."),
  ].filter(Boolean).join("\n");
}

function declarationEditions(row: Declaration) {
  const edition = (locale: "en" | "de") => ({
    text: declarationReceipt({ ...row, locale }),
    actionUrl: siteUrl(`/profile/membership?lang=${locale}`),
  });
  return { en: edition("en"), de: edition("de") };
}

export async function processDeclaration(row: Declaration) {
  const db = getDb();
  if (row.kind === "cancel" && !row.effectiveAt && !row.desiredDate && /^sub_[A-Za-z0-9]+$/.test(row.contractRef)) {
    const [member] = await db.select().from(membershipBilling)
      .where(eq(membershipBilling.subscriptionId, row.contractRef));
    if (member && (row.accountUserId === member.userId || (row.email && member.email.toLowerCase() === row.email))) {
      try {
        await manageRecurringMembership(member.userId, { kind: "cancel", declaration: true });
        const [updated] = await db.select().from(membershipBilling).where(eq(membershipBilling.userId, member.userId));
        if (updated?.cancelAt) {
          const effectiveAt = updated.cancelAt;
          const revised = { ...row, effectiveAt };
          await db.transaction(async (tx) => {
            await tx.update(membershipDeclarations).set({ effectiveAt }).where(eq(membershipDeclarations.id, row.id));
            if (row.confirmedAt && row.expectedEndAt?.getTime() !== effectiveAt.getTime()) {
              await tx.insert(membershipBillingMail).values({
                key: `cancellation-date:${row.id}`, userId: member.userId,
                kind: "cancellation-date", periodAt: new Date(), payload: {
                  subject: row.locale === "de" ? "Bestätigung deiner Kündigung" : "Your cancellation confirmation",
                  text: declarationReceipt(revised),
                  recipient: row.email || undefined,
                  design: {
                    scenario: "cancellation-confirmed",
                    locale: row.locale,
                    actionUrl: siteUrl(`/profile/membership?lang=${row.locale}`),
                    delivery: declarationEditions(revised),
                  },
                },
              }).onConflictDoNothing();
            }
          });
          row = revised;
        }
      } catch {
        // Keep the original declaration for review even if Stripe is unavailable.
      }
    }
  }
  return row;
}

export async function confirmDeclaration(row: Declaration) {
  if (row.email && !row.confirmedAt && await sendBillingEmail(`declaration:${row.id}`, row.email,
    row.kind === "withdraw" ? (row.locale === "de" ? "Eingangsbestätigung deines Widerrufs" : "We received your withdrawal")
      : (row.locale === "de" ? "Eingangsbestätigung deiner Kündigung" : "We received your cancellation"), declarationReceipt(row),
    { scenario: row.kind === "withdraw" ? "withdrawal-received" : "cancellation-received", locale: row.locale, delivery: declarationEditions(row) })) {
    row = { ...row, confirmedAt: new Date() };
    await getDb().update(membershipDeclarations).set({ confirmedAt: row.confirmedAt }).where(eq(membershipDeclarations.id, row.id));
  }
  return row;
}

export async function retryDeclarationConfirmations() {
  const db = getDb();
  const dispatch = alias(billingEmailDispatches, "declaration_mail_dispatch");
  const confirmations = await db.select({ declaration: membershipDeclarations }).from(membershipDeclarations)
    .leftJoin(dispatch, eq(dispatch.key, sql`'declaration:' || ${membershipDeclarations.id}`))
    .where(and(isNull(membershipDeclarations.confirmedAt), billingRecipientCondition(membershipDeclarations.email),
      or(isNull(dispatch.key), billingDispatchReady(dispatch, new Date()))))
    .orderBy(membershipDeclarations.submittedAt).limit(10);
  const cancellations = await db.select({ declaration: membershipDeclarations }).from(membershipDeclarations)
    .innerJoin(membershipBilling, eq(membershipBilling.subscriptionId, membershipDeclarations.contractRef))
    .where(and(eq(membershipDeclarations.kind, "cancel"), isNull(membershipDeclarations.effectiveAt),
      isNull(membershipDeclarations.desiredDate),
      or(eq(membershipDeclarations.accountUserId, membershipBilling.userId),
        and(ne(membershipDeclarations.email, ""), sql`lower(${membershipBilling.email}) = ${membershipDeclarations.email}`))))
    .orderBy(membershipDeclarations.submittedAt).limit(10);

  for (const { declaration: row } of confirmations) await confirmDeclaration(row).catch(() => undefined);
  for (const { declaration } of cancellations) await processDeclaration(declaration);
  return new Set([...confirmations.map(row => row.declaration.id), ...cancellations.map(row => row.declaration.id)]).size;
}

/** A withdrawal we received for this contract and haven't completed yet. */
export async function hasPendingWithdrawal(userId: string, contractRef: string) {
  const [row] = await getDb().select({ id: membershipDeclarations.id }).from(membershipDeclarations)
    .where(and(eq(membershipDeclarations.accountUserId, userId), eq(membershipDeclarations.contractRef, contractRef),
      eq(membershipDeclarations.kind, "withdraw"), isNull(membershipDeclarations.effectiveAt), isNull(membershipDeclarations.reviewedAt)))
    .limit(1);
  return Boolean(row);
}

export async function effectiveWithdrawalDeclarations(userId: string) {
  const rows = await getDb().select({ id: membershipDeclarations.id, effectiveAt: membershipDeclarations.effectiveAt })
    .from(membershipDeclarations).where(and(eq(membershipDeclarations.accountUserId, userId),
      eq(membershipDeclarations.kind, "withdraw"), isNotNull(membershipDeclarations.effectiveAt)))
    .orderBy(desc(membershipDeclarations.effectiveAt), desc(membershipDeclarations.submittedAt));
  return rows.flatMap(row => row.effectiveAt ? [{ id: row.id, effectiveAt: row.effectiveAt }] : []);
}
