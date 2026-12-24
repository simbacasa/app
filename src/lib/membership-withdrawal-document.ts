import type { membershipDeclarations } from "@/db/schema";
import { contribution } from "./membership-contract";
import { membershipContractOrigin, renderMembershipWithdrawal } from "./membership-contract-pdf";
import { declarationReceipt } from "./membership-declaration";

export const withdrawalDocumentHeaders = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

export async function withdrawalDocument(declaration: typeof membershipDeclarations.$inferSelect, cents: unknown) {
  const text = declarationReceipt(declaration);
  const label = declaration.locale === "de" ? "Mitgliedsbeitrag" : "Membership contribution";
  const receipt = typeof cents === "number" && Number.isSafeInteger(cents)
    ? `${text}\n${label}: ${contribution(cents, declaration.locale)}` : text;
  const pdf = await renderMembershipWithdrawal(receipt, declaration.locale, membershipContractOrigin());
  return new Response(new Uint8Array(pdf), { headers: {
    ...withdrawalDocumentHeaders, "Content-Type": "application/pdf",
    "Content-Disposition": 'attachment; filename="simbacasa-withdrawal-declaration.pdf"',
  } });
}
