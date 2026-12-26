import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { publishingMemberships } from "@/db/schema";
import { authErrorResponse, currentUser, UnauthorizedError } from "@/lib/session";
import { invoiceDownload, invoiceForPayment, invoiceHeaders } from "@/lib/membership-invoice-records";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const headers = invoiceHeaders;
  try {
    // Suspended and removed members keep access to their own invoices.
    const user = await currentUser();
    if (!user) throw new UnauthorizedError();
    const id = Number((await params).id);
    if (!Number.isSafeInteger(id) || id < 1 || id > 2_147_483_647) {
      return new Response("Invoice not found.", { status: 404, headers });
    }
    const [payment] = await getDb().select({ reference: publishingMemberships.externalRef })
      .from(publishingMemberships).where(and(eq(publishingMemberships.id, id), eq(publishingMemberships.userId, user.id)));
    const invoice = payment?.reference && await invoiceForPayment(user.id, payment.reference);
    if (!invoice) return new Response("No invoice is available for this payment.", { status: 404, headers });
    return await invoiceDownload(invoice, new URL(request.url).searchParams.get("original") === "1");
  } catch (error) {
    return authErrorResponse(error) ?? new Response("We couldn’t open your invoice. Please try again later.", { status: 502, headers });
  }
}
