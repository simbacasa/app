import { and, eq, gt, sql } from "drizzle-orm";
import { createHash } from "node:crypto";
import { getDb } from "@/db";
import { membershipDeclarations } from "@/db/schema";
import { renewalTestEnabled } from "@/lib/membership-contract";
import { declarationReceipt, processDeclaration } from "@/lib/membership-declaration";

export async function POST(request: Request) {
  if (!renewalTestEnabled()) return new Response(null, { status: 404 });
  const body = await request.json().catch(() => null);
  const kind = body?.kind;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const contractRef = typeof body?.contractRef === "string" ? body.contractRef.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const desiredDate = typeof body?.desiredDate === "string" ? body.desiredDate : "";
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  const locale = body?.locale === "de" ? "de" : "en";
  if (!["cancel", "extraordinary", "withdraw"].includes(kind)
    || !name || name.length > 150 || !contractRef || contractRef.length > 150
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254
    || (desiredDate && !/^\d{4}-\d{2}-\d{2}$/.test(desiredDate))
    || reason.length > 1500 || (kind === "extraordinary" && !reason)) {
    return Response.json({ code: "invalid" }, { status: 400 });
  }
  const now = new Date();
  const id = createHash("sha256").update(JSON.stringify([kind, name, contractRef, email, desiredDate, reason, locale])).digest("hex").slice(0, 24);
  const row = await getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${"declaration:" + email}, 0))`);
    const [existing] = await tx.select().from(membershipDeclarations).where(eq(membershipDeclarations.id, id));
    if (existing) return existing;
    const recent = await tx.select({ id: membershipDeclarations.id }).from(membershipDeclarations)
      .where(and(eq(membershipDeclarations.email, email), gt(membershipDeclarations.submittedAt, new Date(now.getTime() - 3_600_000)))).limit(5);
    if (recent.length >= 5) return null;
    const [inserted] = await tx.insert(membershipDeclarations).values({
      id, kind, name, contractRef, email, locale, submittedAt: now,
      desiredDate: desiredDate || null, reason: kind === "extraordinary" ? reason : null,
    }).returning();
    return inserted;
  });
  if (!row) return Response.json({ code: "limit" }, { status: 429 });
  const accepted = await processDeclaration(row);
  return Response.json({ receipt: declarationReceipt(accepted) });
}
