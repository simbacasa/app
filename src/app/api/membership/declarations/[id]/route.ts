import { and, eq, isNotNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { membershipBillingEvents, membershipDeclarations } from "@/db/schema";
import { withdrawalDocument, withdrawalDocumentHeaders as headers } from "@/lib/membership-withdrawal-document";
import { authErrorResponse, requireUser } from "@/lib/session";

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
    return await withdrawalDocument(declaration, event?.cents);
  } catch (error) {
    return authErrorResponse(error) ?? new Response(null, { status: 503, headers });
  }
}
