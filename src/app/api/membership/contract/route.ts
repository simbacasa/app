import { readContractConfirmation } from "@/lib/membership-contract-email";
import { authErrorResponse, requireUser } from "@/lib/session";

export async function GET() {
  try {
    const member = await requireUser();
    const confirmation = await readContractConfirmation(member.id);
    if (!confirmation) return new Response(null, { status: 404 });
    return new Response(confirmation.text, { headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": 'attachment; filename="simbacasa-membership.txt"',
      "Cache-Control": "private, no-store",
    } });
  } catch (error) {
    return authErrorResponse(error) ?? new Response(null, { status: 503 });
  }
}
