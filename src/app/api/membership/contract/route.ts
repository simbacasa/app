import { membershipContractOrigin, renderMembershipContract } from "@/lib/membership-contract-pdf";
import { readContractConfirmation } from "@/lib/membership-contract-email";
import { authErrorResponse, requireUser } from "@/lib/session";

export async function GET() {
  try {
    const member = await requireUser();
    const confirmation = await readContractConfirmation(member.id);
    if (!confirmation) return new Response(null, { status: 404 });
    const pdf = await renderMembershipContract(confirmation, membershipContractOrigin());
    return new Response(new Uint8Array(pdf), { headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="simbacasa-membership-confirmation.pdf"',
      "Cache-Control": "private, no-store",
    } });
  } catch (error) {
    return authErrorResponse(error) ?? new Response(null, { status: 503 });
  }
}
