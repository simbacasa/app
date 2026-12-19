import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { membershipBillingMail, publishingMemberships } from "@/db/schema";
import { recordHqAudit, requireHqAdmin } from "@/lib/hq-session";
import { invoiceDownload, invoiceForPayment, invoiceHeaders, invoiceModeAvailable, invoiceOwners } from "@/lib/membership-invoice-records";
import { membershipContractOrigin, renderMembershipContract } from "@/lib/membership-contract-pdf";
import { authErrorResponse } from "@/lib/session";
import { stripe } from "@/lib/stripe-membership";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const missing = () => new Response("Document not found.", { status: 404, headers: invoiceHeaders });
  try {
    const actor = await requireHqAdmin(true);
    const { id } = await params;
    const search = new URL(request.url).searchParams;
    if (id === "contract") {
      const member = search.get("member");
      const key = search.get("key");
      if (!member || !key || member.length > 200 || key.length > 200) return missing();
      const [record] = await getDb().select({ payload: membershipBillingMail.payload }).from(membershipBillingMail)
        .where(and(eq(membershipBillingMail.userId, member), eq(membershipBillingMail.key, key), eq(membershipBillingMail.kind, "contract"))).limit(1);
      if (!record?.payload) return missing();
      await recordHqAudit(actor.id, "membership-contract-download", member);
      return new Response(new Uint8Array(await renderMembershipContract(record.payload, membershipContractOrigin())), {
        headers: { ...invoiceHeaders, "Content-Type": "application/pdf",
          "Content-Disposition": 'attachment; filename="simbacasa-membership-confirmation.pdf"' },
      });
    }
    if (!invoiceModeAvailable()) return missing();
    const paymentId = Number(id);
    if (Number.isSafeInteger(paymentId) && paymentId > 0 && paymentId <= 2147483647) {
      const [payment] = await getDb().select().from(publishingMemberships).where(eq(publishingMemberships.id, paymentId)).limit(1);
      const invoice = payment?.externalRef && await invoiceForPayment(payment.userId, payment.externalRef);
      if (!invoice) return missing();
      await recordHqAudit(actor.id, "membership-invoice-open", invoice.id);
      return await invoiceDownload(invoice, search.get("original") === "1");
    }
    if (!/^in_[a-zA-Z0-9_]+$/.test(id)) return missing();
    const resolveOwner = await invoiceOwners();
    const invoice = await stripe().invoices.retrieve(id);
    if (!resolveOwner(invoice)) return missing();
    await recordHqAudit(actor.id, "membership-invoice-open", invoice.id);
    return await invoiceDownload(invoice, search.get("original") === "1");
  } catch (error) {
    return authErrorResponse(error) ?? new Response("We couldn’t open this document.", { status: 502, headers: invoiceHeaders });
  }
}
