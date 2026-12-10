import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { publishingMemberships } from "@/db/schema";
import { authErrorResponse, requireUser } from "@/lib/session";
import { membershipInvoiceUrl } from "@/lib/stripe-membership";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
  try {
    const user = await requireUser();
    const id = Number((await params).id);
    if (!Number.isSafeInteger(id) || id < 1 || id > 2_147_483_647) {
      return new Response("Invoice not found.", { status: 404, headers });
    }
    const [payment] = await getDb().select({ reference: publishingMemberships.externalRef })
      .from(publishingMemberships).where(and(eq(publishingMemberships.id, id), eq(publishingMemberships.userId, user.id)));
    const url = payment?.reference && await membershipInvoiceUrl(user.id, payment.reference);
    if (!url) return new Response("No invoice is available for this payment.", { status: 404, headers });
    return new Response(null, { status: 303, headers: { ...headers, Location: url } });
  } catch (error) {
    return authErrorResponse(error) ?? new Response("We couldn’t open your invoice. Please try again later.", { status: 502, headers });
  }
}
