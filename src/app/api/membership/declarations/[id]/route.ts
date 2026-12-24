import { and, eq, isNotNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { membershipBillingEvents, membershipDeclarations } from "@/db/schema";
import { contribution } from "@/lib/membership-contract";
import { membershipContractOrigin, renderMembershipWithdrawal } from "@/lib/membership-contract-pdf";
import { declarationReceipt } from "@/lib/membership-declaration";
import { authErrorResponse, requireUser } from "@/lib/session";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await requireUser();
    const { id } = await params;
    if (!/^[a-f0-9]{24}$/.test(id)) return new Response(null, { status: 404, headers });
    const db = getDb();
    const [declaration] = await db.select().from(membershipDeclarations).where(and(
      eq(membershipDeclarations.id, id), eq(membershipDeclarations.accountUserId, member.id),
      eq(membershipDeclarations.kind, "withdraw"), isNotNull(membershipDeclarations.effectiveAt),
    ));
    if (!declaration) return new Response(null, { status: 404, headers });
    const [event] = await db.select({ cents: sql<unknown>`${membershipBillingEvents.details}->'cents'` })
      .from(membershipBillingEvents).where(and(eq(membershipBillingEvents.userId, member.id),
        eq(membershipBillingEvents.kind, "withdrawal"), sql`${membershipBillingEvents.details}->>'declarationId' = ${id}`));
    const text = declarationReceipt(declaration);
    const label = declaration.locale === "de" ? "Mitgliedsbeitrag" : "Membership contribution";
    const receipt = typeof event?.cents === "number" && Number.isSafeInteger(event.cents)
      ? `${text}\n${label}: ${contribution(event.cents, declaration.locale)}` : text;
    const pdf = await renderMembershipWithdrawal(receipt, declaration.locale, membershipContractOrigin());
    return new Response(new Uint8Array(pdf), { headers: {
      ...headers, "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="simbacasa-withdrawal-declaration.pdf"',
    } });
  } catch (error) {
    return authErrorResponse(error) ?? new Response(null, { status: 503, headers });
  }
}
