import { and, eq, gt, inArray, sql } from "drizzle-orm";
import { after } from "next/server";
import { createHash } from "node:crypto";
import { getDb } from "@/db";
import { membershipBillingEvents, membershipDeclarations } from "@/db/schema";
import { renewalTestEnabled } from "@/lib/membership-contract";
import { membershipDeclarationPrefill } from "@/lib/membership-declaration-prefill";
import { sendMembershipMail } from "@/lib/membership-mail";
import { confirmDeclaration, declarationReceipt, processDeclaration } from "@/lib/membership-declaration";

export async function GET(request: Request) {
  if (!renewalTestEnabled()) return new Response(null, { status: 404 });
  const locale = new URL(request.url).searchParams.get("lang") === "de" ? "de" : "en";
  return Response.json({ prefill: (await membershipDeclarationPrefill(locale))?.details }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: Request) {
  if (!renewalTestEnabled()) return new Response(null, { status: 404 });
  const now = new Date();
  const body = await request.json().catch(() => null);
  const kind = body?.kind;
  const locale = body?.locale === "de" ? "de" : "en";
  const account = body?.useAccountDetails === true ? await membershipDeclarationPrefill(locale) : undefined;
  const prefill = account?.details;
  if (body?.useAccountDetails === true && (!prefill || (body.expectedContractRef && body.expectedContractRef !== prefill.contractRef))) {
    return Response.json({ code: "details-changed" }, { status: 409 });
  }
  const name = (prefill?.name ?? (typeof body?.name === "string" ? body.name : "")).trim();
  const reference = typeof body?.contractRef === "string" ? body.contractRef.trim() : "";
  const details = typeof body?.contractDetails === "string" ? body.contractDetails.trim() : "";
  const contractRef = prefill?.contractRef || reference || details;
  const email = ((typeof body?.email === "string" && body.email.trim()) || prefill?.email || "").trim().toLowerCase();
  const desiredDate = typeof body?.desiredDate === "string" ? body.desiredDate : "";
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(desiredDate) ? new Date(`${desiredDate}T00:00:00Z`) : null;
  if (!["cancel", "extraordinary", "withdraw"].includes(kind)
    || !name || name.length > 150 || (!contractRef && !email) || contractRef.length > 150
    || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) || email.length > 254
    || (desiredDate && (!date || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== desiredDate))
    || reason.length > 1500 || (kind === "extraordinary" && !reason)) {
    return Response.json({ code: "invalid" }, { status: 400 });
  }
  const declaration = [kind, name, contractRef, email, desiredDate, reason];
  const fingerprint = (values: unknown[]) => createHash("sha256").update(JSON.stringify(values)).digest("hex").slice(0, 24);
  const id = fingerprint(declaration);
  const equivalent = [id, fingerprint([...declaration, "en"]), fingerprint([...declaration, "de"])];
  const row = await getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${"declaration:" + (email || contractRef)}, 0))`);
    const [existing] = await tx.select().from(membershipDeclarations).where(inArray(membershipDeclarations.id, equivalent)).orderBy(membershipDeclarations.submittedAt).limit(1);
    if (existing) return existing;
    const recent = await tx.select({ id: membershipDeclarations.id }).from(membershipDeclarations)
      .where(and(email ? eq(membershipDeclarations.email, email) : eq(membershipDeclarations.contractRef, contractRef), gt(membershipDeclarations.submittedAt, new Date(now.getTime() - 3_600_000)))).limit(5);
    if (recent.length >= 5) return null;
    const [inserted] = await tx.insert(membershipDeclarations).values({
      id, kind, name, contractRef, email, locale, submittedAt: now,
      accountUserId: prefill?.contractRef ? account?.accountId : undefined,
      expectedEndAt: kind === "cancel" && !desiredDate && prefill?.expectedEndAt
        ? new Date(prefill.expectedEndAt) : null,
      desiredDate: desiredDate || null, reason: kind === "extraordinary" ? reason : null,
    }).returning();
    return inserted;
  });
  if (!row) return Response.json({ code: "limit" }, { status: 429 });
  let accepted = row;
  try {
    accepted = await confirmDeclaration(row);
  } catch {
    // The declaration has already been received. Preserve its timestamp and receipt.
  }
  if (row.kind === "cancel" && !row.effectiveAt) after(async () => {
    const processed = await processDeclaration(accepted);
    if (processed.effectiveAt) await sendMembershipMail(new Date(), row.accountUserId ?? undefined);
  });
  const receipt = declarationReceipt({ ...accepted, locale });
  let refundStatus: "pending" | "completed" | undefined;
  if (accepted.kind === "withdraw" && accepted.accountUserId && accepted.accountUserId === account?.accountId) {
    const events = await getDb().select({ kind: membershipBillingEvents.kind,
      refundId: sql<string | null>`${membershipBillingEvents.details}->>'refundId'`,
    }).from(membershipBillingEvents).where(and(
      eq(membershipBillingEvents.userId, accepted.accountUserId),
      inArray(membershipBillingEvents.kind, ["withdrawal", "withdrawal-pending"]),
      sql`${membershipBillingEvents.details}->>'declarationId' = ${accepted.id}`,
    )).catch(() => []);
    if (events.some(event => event.kind === "withdrawal" && Boolean(event.refundId))) refundStatus = "completed";
    else if (!accepted.effectiveAt && events.some(event => event.kind === "withdrawal-pending")) refundStatus = "pending";
  }
  const refundLine = refundStatus === "completed" ? (locale === "de" ? "Erstattung abgeschlossen" : "Refund completed")
    : refundStatus === "pending" ? (locale === "de" ? "Erstattung steht noch aus" : "Refund pending") : undefined;
  return Response.json({ receipt: refundLine ? `${receipt}\n${refundLine}` : receipt, emailConfirmed: !!accepted.confirmedAt,
    processed: accepted.kind === "cancel" && !!accepted.effectiveAt });
}
